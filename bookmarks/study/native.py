# SPDX-License-Identifier: Apache-2.0
"""Test synthetic bookmark files with the startup importer of a disposable Firefox profile."""

from __future__ import annotations
import argparse
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import quote, urlsplit, urlunsplit
from collections import Counter
from html.parser import HTMLParser

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from fixtures import Mark, html, suite  # noqa: E402


class Parser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.heading = ""
        self.target = None
        self.value = None
        self.records = []

    def handle_starttag(self, tag, attrs):
        if tag == "dl":
            self.stack.append(self.heading)
            self.heading = ""
        if tag in {"h3", "a"}:
            self.value = ""
            self.target = dict(attrs).get("href")

    def handle_data(self, data):
        if self.value is not None:
            self.value += data

    def handle_endtag(self, tag):
        if tag == "dl":
            self.stack.pop()
        if tag == "h3":
            self.heading = self.value
            self.value = None
        if tag == "a":
            self.records.append(
                Mark(tuple(filter(None, self.stack)), self.value, self.target)
            )
            self.target = self.value = None


def read(text):
    parser = Parser()
    parser.feed(text)
    parser.close()
    assert not parser.stack
    return parser.records


def key(url):
    """Only a reference for the specific web URLs generated in fixtures.py."""
    t = urlsplit(url)
    assert t.hostname.endswith(
        (".example.com", ".example.net", ".example.org")
    ) or t.hostname in ("example.com", "example.net", "example.org")
    assert t.scheme in ("http", "https") and not t.username and not t.password
    assert t.port in (None, 443 if t.scheme == "https" else 80)

    def enc(s):
        return quote(s, safe="/%?:&=()+.-_~")

    return urlunsplit(
        (t.scheme, t.hostname, enc(t.path or "/"), enc(t.query), enc(t.fragment))
    )


def addresses(items):
    return Counter(key(x.url) for x in items)


def full(items):
    return Counter((key(x.url), x.folder, x.name) for x in items)


def cycle(firefox, source):
    original = read(source)
    canonical = addresses(original)
    with TemporaryDirectory(prefix="temporary-bookmark-test-") as tmp:
        root = Path(tmp)
        settings = {
            "browser.places.importBookmarksHTML": True,
            "browser.bookmarks.autoExportHTML": True,
            "browser.bookmarks.restore_default_bookmarks": False,
            "browser.bookmarks.testing.skipDefaultBookmarksImport": False,
            "browser.shell.checkDefaultBrowser": False,
            "browser.newtabpage.enabled": False,
            "datareporting.healthreport.uploadEnabled": False,
            "datareporting.policy.dataSubmissionEnabled": False,
            "toolkit.telemetry.enabled": False,
            "app.update.auto": False,
            "network.captive-portal-service.enabled": False,
            "network.connectivity-service.enabled": False,
        }
        (root / "user.js").write_text(
            "".join(
                f"user_pref({json.dumps(k)}, {json.dumps(v)});\n"
                for k, v in settings.items()
            ),
            encoding="utf8",
        )
        file = root / "bookmarks.html"
        file.write_text(source, encoding="utf8")
        page = root / "blank.html"
        page.write_text(
            "<!doctype html><title>Bookmarks</title><body>Empty test</body>",
            encoding="utf8",
        )
        cmd = [
            str(firefox),
            "-no-remote",
            "-profile",
            str(root),
            "-headless",
            "-screenshot",
            str(root / "render.png"),
            page.resolve().as_uri(),
        ]
        subprocess.run(cmd, capture_output=True, check=True, timeout=40)
        after = file.read_text(encoding="utf8")
        if after == source or not (root / "places.sqlite").is_file():
            raise ValueError("Expected a fresh export from Firefox")
        db = sqlite3.connect(
            (root / "places.sqlite").resolve().as_uri() + "?mode=ro", uri=True
        )
        try:
            stored = Counter(
                key(r[0])
                for r in db.execute(
                    "SELECT p.url FROM moz_bookmarks b JOIN moz_places p ON b.fk=p.id WHERE b.type=1"
                )
            )
        finally:
            db.close()
        exported = read(after)
        if stored != addresses(exported):
            raise ValueError("Stored and exported addresses differ")
        if stored != canonical:
            raise ValueError("Round trip changed the expected address multiset")
        if full(original) != full(exported):
            raise ValueError("Title or path changed")
        return after, exported


def run(firefox, output):
    output.mkdir(exist_ok=True, parents=True)
    table = []
    for tag, a, b in suite():
        raw, current = cycle(firefox, html(b))
        (output / (tag + ".html")).write_text(raw, encoding="utf8")
        (output / (tag + "-source.html")).write_text(html(a), encoding="utf8")
        aa, bb = addresses(a), addresses(current)
        result = {
            "case": tag,
            "source": len(a),
            "stored": len(current),
            "missing": sum((aa - bb).values()),
            "extra": sum((bb - aa).values()),
            "rewritten": sum(
                (Counter(x.url for x in b) - Counter(x.url for x in current)).values()
            ),
        }
        table.append(result)
        print(*result.values(), flush=True)
    (output / "first.json").write_text(
        json.dumps(table, indent=2) + "\n", encoding="utf8"
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("firefox", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    run(args.firefox.resolve(strict=True), args.output.resolve())
