"""Capture the built-in demo for link previews in Playwright. No user data."""

from pathlib import Path
import argparse
import re
from base64 import b64encode
from hashlib import sha256
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
STYLE = """
header,.title p,.route,.caption,#check,#limits,#study,footer,#checkSample {display:none}
body,html{height:630px;overflow:hidden}
.wrap {width:1080px}
.title{margin:45px 0 30px}
.eyebrow{font-size:18px}
.title h1{font-size:56px;line-height:1.1;margin:12px 0}
.verdict{gap:24px}
.verdict .eyebrow{font-size:16px}
.verdict .fine{font-size:14px}
.verdict h2{font-size:35px}
.verdict #reason{font-size:17px}
.sample li b,.sample li>span{font-size:15px}
"""


def render(pw, channel):
    b = pw.chromium.launch(channel=channel)
    for lang in ["en", "zh"]:
        p = b.new_page(
            offline=True, viewport={"width": 1200, "height": 630}, device_scale_factor=1
        )

        def digest(css):
            return b64encode(sha256(css.encode()).digest()).decode()

        html = (ROOT / ("zh" if lang == "zh" else "") / "index.html").read_text(
            encoding="utf-8"
        )
        original = re.search(r"<style>(.*?)</style>", html, re.S)[1]
        content = html.replace(digest(original), digest(original + STYLE)).replace(
            "</style>", STYLE + "</style>"
        )
        with TemporaryDirectory() as temp:
            draft = Path(temp) / "card.html"
            draft.write_text(content, encoding="utf-8")
            p.goto(draft.as_uri())
        expect(p.locator("#judgment")).not_to_have_text("")
        p.screenshot(path=ROOT / f"card-{lang}.png")
        p.close()
    b.close()


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--channel", help="e.g. chrome for installed Chrome")
    args = cli.parse_args()
    with sync_playwright() as pw:
        render(pw, args.channel)
