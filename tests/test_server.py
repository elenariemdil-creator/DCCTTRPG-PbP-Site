import json
import threading
import tempfile
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import server
from server import create_account, get_account, load_campaign, save_campaign


class CampaignStorageTests(unittest.TestCase):
    def test_campaign_survives_database_reopen(self):
        with tempfile.TemporaryDirectory() as directory:
            database_path = Path(directory) / "campaign.sqlite3"
            campaign = {
                "campaign": "Test Crawl",
                "character": {"name": "Crawler"},
                "posts": [{"text": "Still here"}],
            }

            saved = save_campaign(campaign, database_path)

            self.assertEqual(saved["campaign"], campaign)
            self.assertIsNotNone(saved["updatedAt"])
            self.assertEqual(load_campaign(database_path)["campaign"], campaign)

    def test_empty_database_has_no_campaign(self):
        with tempfile.TemporaryDirectory() as directory:
            self.assertIsNone(load_campaign(Path(directory) / "campaign.sqlite3"))

    def test_accounts_have_isolated_campaigns_and_no_password(self):
        with tempfile.TemporaryDirectory() as directory:
            database_path = Path(directory) / "campaign.sqlite3"
            first = create_account("CrawlerOne", database_path)
            second = create_account("CrawlerTwo", database_path)
            first_campaign = {
                "campaign": "First Crawl",
                "character": {"name": "First"},
                "posts": [],
            }
            second_campaign = {
                "campaign": "Second Crawl",
                "character": {"name": "Second"},
                "posts": [],
            }

            save_campaign(first_campaign, database_path, first["id"])
            save_campaign(second_campaign, database_path, second["id"])

            self.assertNotIn("password", first)
            self.assertEqual(get_account(first["token"], database_path)["username"], "CrawlerOne")
            self.assertEqual(load_campaign(database_path, first["id"])["campaign"], first_campaign)
            self.assertEqual(load_campaign(database_path, second["id"])["campaign"], second_campaign)
            self.assertIsNone(get_account("invalid-token", database_path))

    def test_first_account_claims_legacy_campaign(self):
        with tempfile.TemporaryDirectory() as directory:
            database_path = Path(directory) / "campaign.sqlite3"
            legacy = {"campaign": "Old Crawl", "character": {}, "posts": []}
            save_campaign(legacy, database_path)

            account = create_account("LegacyPlayer", database_path)

            self.assertEqual(load_campaign(database_path, account["id"])["campaign"], legacy)
            self.assertEqual(load_campaign(database_path)["campaign"], legacy)

    def test_invalid_usernames_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(ValueError):
                create_account("a bad name", Path(directory) / "campaign.sqlite3")


class CampaignApiTests(unittest.TestCase):
    def test_api_authenticates_and_isolates_account_campaigns(self):
        with tempfile.TemporaryDirectory() as directory:
            database_path = Path(directory) / "campaign.sqlite3"

            test_handler = type(
                "TestHandler",
                (server.CampaignRequestHandler,),
                {"database_path": database_path},
            )

            httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), test_handler)
            thread = threading.Thread(target=httpd.serve_forever, daemon=True)
            thread.start()
            base_url = f"http://127.0.0.1:{httpd.server_port}"

            def request(path, method="GET", body=None, token=None):
                headers = {}
                data = None
                if body is not None:
                    headers["Content-Type"] = "application/json"
                    data = json.dumps(body).encode()
                if token:
                    headers["Authorization"] = f"Bearer {token}"
                req = Request(f"{base_url}{path}", data=data, headers=headers, method=method)
                try:
                    with urlopen(req) as response:
                        return response.status, json.loads(response.read())
                except HTTPError as error:
                    return error.code, json.loads(error.read())

            try:
                status, _ = request("/api/campaign")
                self.assertEqual(status, 401)

                status, first = request(
                    "/api/account", "POST", {"username": "FirstCrawler"}
                )
                self.assertEqual(status, 201)
                status, second = request(
                    "/api/account", "POST", {"username": "SecondCrawler"}
                )
                self.assertEqual(status, 201)
                self.assertEqual(
                    request("/api/account", "POST", {"username": "FirstCrawler"})[0],
                    409,
                )
                self.assertNotIn("password", first)
                self.assertEqual(
                    request("/api/account", token=first["token"])[1]["username"],
                    "FirstCrawler",
                )
                first_campaign = {"campaign": "First", "character": {}, "posts": []}
                second_campaign = {"campaign": "Second", "character": {}, "posts": []}

                malformed_campaigns = [
                    {"campaign": "bad post", "character": {}, "posts": [None]},
                    {
                        "campaign": "bad skill",
                        "character": {"skills": [None]},
                        "posts": [],
                    },
                    {
                        "campaign": "bad pet",
                        "character": {"pet": {"attacks": [None]}},
                        "posts": [],
                    },
                ]
                for malformed in malformed_campaigns:
                    self.assertEqual(
                        request("/api/campaign", "PUT", malformed, first["token"])[0],
                        400,
                    )
                self.assertEqual(
                    request("/api/campaign", "PUT", first_campaign, first["token"])[0],
                    200,
                )
                status, result = request("/api/campaign", token=second["token"])
                self.assertEqual(status, 200)
                self.assertIsNone(result)
                self.assertEqual(
                    request("/api/campaign", "PUT", second_campaign, second["token"])[0],
                    200,
                )
                self.assertEqual(
                    request("/api/campaign", token=first["token"])[1]["campaign"],
                    first_campaign,
                )
                self.assertEqual(
                    request("/api/campaign", token=second["token"])[1]["campaign"],
                    second_campaign,
                )
                self.assertEqual(
                    request("/api/campaign", "PUT", first_campaign)[0], 401
                )
            finally:
                httpd.shutdown()
                httpd.server_close()
                thread.join()


if __name__ == "__main__":
    unittest.main()
