# Dungeon Crawler Carl — Play by Post

A browser-based play-by-post campaign console with a character sheet, searchable
rules reference, d20 roller, and session feed.

The character sheet includes the supplied form sections for enhanced and
unenhanced stats, skills and attacks, health and resources, hotlist and
inventory, gear, abilities, sponsors, pets, mounts, personal space, affiliations,
and character history.

## Run locally

Requires Python 3.9 or newer; the backend uses only the Python standard library.
The interface styles are served locally and do not depend on a third-party CDN.

```sh
python3 server.py
```

Open <http://127.0.0.1:8000>. Create a unique username to start. The server
creates `data/campaign.sqlite3` on first use and stores a separate campaign for
each account. Campaign changes and posts are saved to the server; campaign
JSON can also be imported or exported from the header.

Set `DCC_HOST` and `DCC_PORT` to change the bind address and port. For example:

```sh
DCC_HOST=0.0.0.0 DCC_PORT=8000 python3 server.py
```

Set `DCC_DATABASE_PATH` to store the SQLite database somewhere else.

## Deploy to GitHub Pages

In the repository settings, open **Pages**, select **Deploy from a branch**,
choose the `main` branch and `/ (root)`, then save. GitHub Pages serves the
static interface directly from the repository; relative asset links work when
the repository is hosted under a project subpath.

GitHub Pages does not run the Python server. On Pages, usernames are local
browser labels and each browser stores its own campaign in `localStorage`;
data does not sync across browsers or devices. Use **Export campaign** for
backups and **Import campaign** to restore them. The SQLite backend and
server-synced accounts are available when running `python3 server.py`.

## Accounts and access

Accounts use a username only; there is no password or cross-device sign-in.
The browser stores a random access token and automatically resumes that account
on that browser. **Keep the browser's site data and token safe:** clearing site
data, changing browsers/devices, or losing the token makes that account
unrecoverable. Usernames are identifiers, not proof of identity. Campaigns are
isolated per account, but anyone with access to the browser or its token can
use that account. The app keeps a local browser copy and can still open it when
the server is temporarily unreachable.

Run the server only on a trusted network; do not expose it directly to the
public internet or put sensitive information in it. The app loads the campaign
when opened, but does not provide live collaboration or conflict resolution
for simultaneous edits.

The SQLite database is local runtime data and is intentionally not tracked by
Git. Back it up along with the server if you need to preserve the campaign.

## Development

Run the backend tests with:

```sh
python3 -m unittest discover -s tests
node tests/test_script.js
```

`ruleBook.md` contains the compact, paraphrased rules reference used by the
project; it is a navigation aid, not a replacement for the complete rulebook.
