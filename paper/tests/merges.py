"""Compare the browser's per-page results to pypdf on the merge study outputs.

Run study/merge.py with --examples, then pass the output directory to this file.
Needs Playwright and the current Chrome, Firefox and WebKit binaries.
"""

import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
demo = root / "demo"
ref = json.loads((root / "study" / "merge.json").read_bytes())


def check(browser, folder):
    p = browser.new_page(offline=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)[:130]))
    p.goto((root / "index.html").as_uri())
    checked = 0
    for engine, group in ref["runs"].items():
        if not (folder / (engine + "-1.pdf")).exists():
            continue
        for i, (parts, row) in enumerate(
            zip(ref["cases"], group["rows"], strict=True), 1
        ):
            name = engine + "-" + str(i) + ".pdf"
            p.set_input_files("#current", folder / name)
            p.set_input_files("#refs", [demo / (part + ".pdf") for part in parts])
            assert p.locator("#results").is_hidden()
            p.click("#run")
            p.wait_for_function(
                "()=>document.querySelector('#problem').textContent||!document.querySelector('#results').hidden",
                timeout=15000,
            )
            assert not p.locator("#problem").text_content(), name
            # The first section holds the delta. The second, when present,
            # lists the final document's page entries, including duplicates.
            items = p.locator("#review > section:nth-child(2) article")
            values = items.locator(".reading").all_text_contents()
            titles = items.locator("b").all_text_contents()
            expected = [ref["alternatives"][k] for k in row["figureTexts"]]
            pages = (
                [n for n, k in enumerate(parts, 1) if k != "bridge"] if expected else []
            )
            assert values == expected, (name, values, expected)
            assert titles == [
                "p. " + str(n) + " · #" + str(j) for j, n in enumerate(pages, 1)
            ], name
            assert not errors, errors[:1]
            checked += 1
    p.close()
    assert checked >= 20
    return checked


if __name__ == "__main__":
    if not __debug__:
        raise ValueError("Enable assertions")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    folder = parser.parse_args().folder
    with sync_playwright() as pw:
        for name, b in [
            ("chrome", pw.chromium),
            ("firefox", pw.firefox),
            ("webkit", pw.webkit),
        ]:
            browser = b.launch(channel="chrome" if name == "chrome" else None)
            print(
                name,
                browser.version,
                check(browser, folder),
                "joins matched",
                flush=True,
            )
            browser.close()
