# SPDX-License-Identifier: Apache-2.0
"""Create README images from the sample on the standalone page."""

from pathlib import Path
import argparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CSS = """
html {background:#f7f7f5}
.wrap{width:1076px}
header{height:110px;padding-top:18px}
header nav,.lead .actions,.storyActions,#files,#report,.scope,footer,.again{display:none}
header .word{font-size:29px}
header .word svg{height:44px;width:38px}
header:after{content:"Bookmarks HTML   /   Markdown";font:650 18px var(--mono);letter-spacing:.02em;color:var(--dim)}
.lead{padding:54px 0 0;gap:36px;grid-template-columns:1.13fr 1fr}
.lead h1{font-size:58px;line-height:1.16;margin:16px 0 21px}
html:lang(zh) .lead h1{font-size:51px}
.lead .cap{font-size:16px}
.leadText>p:not(.cap){font-size:21px;line-height:1.58}
.postcard{padding:27px 28px 25px}
.stamp{font-size:17px}
.ribbon,.ribbon strong{font-size:18px}
.tiles i{height:54px;font-size:18px}
#illustration{font-size:18px;min-height:0;margin:18px 0 0}
"""
if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--channel")
    args = cli.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            **({"channel": args.channel} if args.channel else {})
        )
        for lang in ("", "zh"):
            p = browser.new_page(offline=True, viewport={"width": 1200, "height": 630})
            p.goto((ROOT / lang / "index.html").as_uri())
            p.locator("#report").wait_for()
            p.add_style_tag(content=CSS)
            rect = p.locator("#story").bounding_box()
            assert rect["y"] + rect["height"] < 612
            p.screenshot(path=ROOT / ("cover-zh.png" if lang else "cover.png"))
            p.close()
        browser.close()
