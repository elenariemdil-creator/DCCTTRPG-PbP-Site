#!/usr/bin/env python3
"""Serve the campaign site and persist its shared state in SQLite."""

import json
import hashlib
import os
import re
import secrets
from contextlib import closing
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sqlite3
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent
DATABASE_PATH = Path(os.environ.get("DCC_DATABASE_PATH", ROOT / "data" / "campaign.sqlite3"))
MAX_BODY_BYTES = 1_000_000
USERNAME_PATTERN = re.compile(r"^[A-Za-z0-9_-]{3,24}$")


def connect_database(database_path=DATABASE_PATH):
    database_path = Path(database_path)
    database_path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(database_path, timeout=10)
    connection.execute(
        "CREATE TABLE IF NOT EXISTS campaign ("
        "id INTEGER PRIMARY KEY CHECK (id = 1), "
        "state TEXT NOT NULL, "
        "updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))"
        ")"
    )
    connection.execute(
        "CREATE TABLE IF NOT EXISTS accounts ("
        "id INTEGER PRIMARY KEY, "
        "username TEXT NOT NULL COLLATE NOCASE UNIQUE, "
        "token_hash TEXT NOT NULL UNIQUE, "
        "created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))"
        ")"
    )
    connection.execute(
        "CREATE TABLE IF NOT EXISTS user_campaigns ("
        "account_id INTEGER PRIMARY KEY REFERENCES accounts(id), "
        "state TEXT NOT NULL, "
        "updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))"
        ")"
    )
    return connection


def token_digest(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_account(username, database_path=DATABASE_PATH):
    if not isinstance(username, str) or not USERNAME_PATTERN.fullmatch(username):
        raise ValueError("Username must be 3–24 letters, numbers, underscores, or hyphens.")

    token = secrets.token_urlsafe(32)
    with closing(connect_database(database_path)) as connection:
        with connection:
            account_count = connection.execute("SELECT COUNT(*) FROM accounts").fetchone()[0]
            cursor = connection.execute(
                "INSERT INTO accounts (username, token_hash) VALUES (?, ?)",
                (username, token_digest(token)),
            )
            account_id = cursor.lastrowid
            if account_count == 0:
                legacy = connection.execute(
                    "SELECT state FROM campaign WHERE id = 1"
                ).fetchone()
                if legacy is not None:
                    connection.execute(
                        "INSERT INTO user_campaigns (account_id, state) VALUES (?, ?)",
                        (account_id, legacy[0]),
                    )
    return {"id": account_id, "username": username, "token": token}


def get_account(token, database_path=DATABASE_PATH):
    if not isinstance(token, str) or not token:
        return None
    with closing(connect_database(database_path)) as connection:
        row = connection.execute(
            "SELECT id, username FROM accounts WHERE token_hash = ?",
            (token_digest(token),),
        ).fetchone()
    if row is None:
        return None
    return {"id": row[0], "username": row[1]}


def load_campaign(database_path=DATABASE_PATH, account_id=None):
    with closing(connect_database(database_path)) as connection:
        if account_id is None:
            row = connection.execute(
                "SELECT state, updated_at FROM campaign WHERE id = 1"
            ).fetchone()
        else:
            row = connection.execute(
                "SELECT state, updated_at FROM user_campaigns WHERE account_id = ?",
                (account_id,),
            ).fetchone()
    if row is None:
        return None
    return {"campaign": json.loads(row[0]), "updatedAt": row[1]}


def save_campaign(campaign, database_path=DATABASE_PATH, account_id=None):
    serialized = json.dumps(campaign, ensure_ascii=False, separators=(",", ":"))
    with closing(connect_database(database_path)) as connection:
        with connection:
            if account_id is None:
                connection.execute(
                    "INSERT INTO campaign (id, state) VALUES (1, ?) "
                    "ON CONFLICT(id) DO UPDATE SET "
                    "state = excluded.state, "
                    "updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
                    (serialized,),
                )
            else:
                connection.execute(
                    "INSERT INTO user_campaigns (account_id, state) VALUES (?, ?) "
                    "ON CONFLICT(account_id) DO UPDATE SET "
                    "state = excluded.state, "
                    "updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
                    (account_id, serialized),
                )
    return load_campaign(database_path, account_id)


def is_valid_campaign(campaign):
    if not isinstance(campaign, dict):
        return False
    character = campaign.get("character")
    posts = campaign.get("posts")
    if not isinstance(character, dict) or not isinstance(posts, list):
        return False
    if not all(isinstance(post, dict) for post in posts):
        return False
    for field in ("skills", "attacks", "inventoryItems"):
        rows = character.get(field, [])
        if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
            return False
    pet = character.get("pet", {})
    if not isinstance(pet, dict):
        return False
    pet_attacks = pet.get("attacks", [])
    return isinstance(pet_attacks, list) and all(isinstance(attack, dict) for attack in pet_attacks)


class CampaignRequestHandler(SimpleHTTPRequestHandler):
    database_path = DATABASE_PATH

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "same-origin")
        super().end_headers()

    def send_json(self, status, value):
        body = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        if self.headers.get_content_type() != "application/json":
            self.send_json(415, {"error": "Expected application/json."})
            return None
        try:
            length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            self.send_json(400, {"error": "A valid Content-Length is required."})
            return None
        if length < 1 or length > MAX_BODY_BYTES:
            self.send_json(413, {"error": "Request payload is too large or empty."})
            return None
        try:
            return json.loads(self.rfile.read(length))
        except (json.JSONDecodeError, UnicodeDecodeError):
            self.send_json(400, {"error": "Request body must be valid JSON."})
            return None

    def authenticated_account(self):
        scheme, _, token = self.headers.get("Authorization", "").partition(" ")
        if scheme.lower() != "bearer" or not token:
            return None
        return get_account(token, self.database_path)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path not in ("/api/campaign", "/api/account"):
            return super().do_GET()
        try:
            account = self.authenticated_account()
            if account is None:
                self.send_json(401, {"error": "Create an account to continue."})
                return
            if path == "/api/account":
                self.send_json(200, account)
                return
            campaign = load_campaign(self.database_path, account["id"])
        except sqlite3.Error:
            self.send_json(500, {"error": "Campaign storage is unavailable."})
            return
        self.send_json(200, campaign)

    def do_POST(self):
        if urlsplit(self.path).path != "/api/account":
            self.send_json(404, {"error": "Not found."})
            return
        account_data = self.read_json()
        if account_data is None:
            return
        if not isinstance(account_data, dict):
            self.send_json(400, {"error": "Account request must be a JSON object."})
            return
        try:
            account = create_account(account_data.get("username"), self.database_path)
        except ValueError as error:
            self.send_json(400, {"error": str(error)})
            return
        except sqlite3.IntegrityError:
            self.send_json(409, {"error": "That username is already in use."})
            return
        except sqlite3.Error:
            self.send_json(500, {"error": "Account could not be created."})
            return
        self.send_json(201, account)

    def do_PUT(self):
        if urlsplit(self.path).path != "/api/campaign":
            self.send_json(404, {"error": "Not found."})
            return
        account = self.authenticated_account()
        if account is None:
            self.send_json(401, {"error": "Create an account to continue."})
            return
        campaign = self.read_json()
        if campaign is None:
            return
        if not is_valid_campaign(campaign):
            self.send_json(400, {"error": "Campaign contains invalid character, post, or item data."})
            return
        try:
            result = save_campaign(campaign, self.database_path, account["id"])
        except (sqlite3.Error, TypeError, ValueError):
            self.send_json(500, {"error": "Campaign could not be saved."})
            return
        self.send_json(200, result)


def main():
    host = os.environ.get("DCC_HOST", "127.0.0.1")
    port = int(os.environ.get("DCC_PORT", "8000"))
    server = ThreadingHTTPServer((host, port), CampaignRequestHandler)
    print(f"Serving campaign site at http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
