"""Local validation, using the same fixtures for both languages and three engines."""

from playwright.sync_api import sync_playwright
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import os
import re

root = Path(__file__).resolve().parents[1]


def wait(p, s):
    p.locator(s).first.wait_for(timeout=12000)


def grab(p, sel):
    with p.expect_download(timeout=12000) as d:
        p.click(sel)
    return Path(d.value.path()).read_bytes()


def scenario(browser, engine, lang, w, stress=False):
    orig = root / ("zh" if lang == "zh" else "") / "index.html"
    ctx = browser.new_context(
        offline=True, viewport={"width": w, "height": 872}, accept_downloads=True
    )
    p = ctx.new_page()
    p.set_default_timeout(5600)
    errs = []
    remote = []
    p.on("console", lambda m: errs.append(m.text[:150]) if m.type == "error" else None)
    p.on("pageerror", lambda m: errs.append(str(m)[:115]))
    p.on(
        "request",
        lambda r: (
            remote.append(r.url.split(":", 1)[0])
            if r.url.startswith(("http:", "https:", "ws:", "wss:"))
            else None
        ),
    )
    try:
        p.goto(orig.as_uri(), wait_until="load")
        wait(p, "#inspect:enabled")
        assert grab(p, "#sampleZip") == (root / "example.zip").read_bytes()
        assert p.locator("#board").get_attribute("data-state") == "bad"
        assert p.evaluate("document.documentElement.scrollWidth") <= w
        assert p.locator("#preImg").evaluate("e=>e.complete&&e.naturalWidth>0")
        assert p.locator("#postImg").evaluate("e=>e.complete&&e.naturalWidth>0")
        for name, expected in [("move", "good"), ("missing", "lost"), ("swap", "bad")]:
            p.click("#show-" + name)
            wait(p, "#inspect:enabled")
            assert p.locator("#board").get_attribute("data-state") == expected
            if name == "missing":
                assert p.locator("#absent").is_visible()
                p.click("#nextNote")
                assert p.locator("#board").get_attribute("data-state") == "good"
        p.click("#inspect")
        wait(p, "#report .changed")
        assert p.locator("#report .changed").count() == 2
        p.locator("details.result summary").first.click()
        wait(p, ".originals")
        assert "coast/cover.svg" in p.locator(".originals").first.text_content()
        assert p.evaluate("document.documentElement.scrollWidth") <= w
        p.click("#dismiss")
        for mode, n, found in [("swap", 2, 2), ("move", 0, 0), ("missing", 0, 1)]:
            p.locator("#input-prior").set_input_files(root / "example/before")
            p.locator("#input-current").set_input_files(root / "example" / mode)
            p.click("#run")
            wait(p, "#report:visible")
            numbers = json.loads(grab(p, "#summary"))
            assert numbers["mode"] == "compare" and not numbers["example"]
            assert numbers["counts"]["changed"] == n
            assert numbers["paired"]["withCopy"] == found
            assert numbers["paired"]["checked"] == (1 if mode == "missing" else 2)
            assert numbers["counts"]["same"] == (
                2 if mode == "move" else 1 if mode == "missing" else 0
            )
            assert "lighthouse" not in json.dumps(numbers)
            p.click("#dismiss")
        p.click("#single")
        p.locator("#input-current").set_input_files(root / "example/before")
        p.click("#run")
        wait(p, "#report .collision")
        p.locator("details.result summary").first.click()
        wait(p, ".expand")
        assert p.evaluate("document.documentElement.scrollWidth") <= w
        stats = json.loads(grab(p, "#summary"))
        assert stats["flat"]["minimum"] == stats["flat"]["conflicts"] == 1
        assert "coast/cover.svg" in grab(p, "#details").decode()
        p.click("#clear")
        assert "coast/cover.svg" not in p.locator("#report").text_content()
        p.click("#study-ml")
        assert p.locator("#flatValue").text_content() == "2,573"
        p.click("#study-data")
        assert p.locator("#localValue").text_content() == "10"
        if stress:
            with TemporaryDirectory() as folder:
                docs = Path(folder) / "folder-naïve"
                docs.mkdir()
                title = "A-private-私密-" + "w" * 151 + ".md"
                (docs / title).write_text(
                    "# Private contents 9945\n\n![](v%C3%A9.png) ![broken](q.png)\n\n![](https://example.invalid/placeholder.png)\n"
                )
                (docs / "vé.png").write_text("Private picture")
                for i in range(75):
                    (docs / f"n{i}.md").write_text("![](img" + str(i) + ".png)")
                (docs / "empty.md").write_text(" ")
                p.locator("#input-current").set_input_files(docs)
                p.click("#run")
                wait(p, "#report .gap")
                raw = grab(p, "#summary")
                s = json.loads(raw)
                assert (
                    s["counts"]["gap"] == 76
                    and s["counts"]["skipped"] == 1
                    and s["counts"]["found"] == 1
                )
                assert not re.search(
                    "private|vé.png|placeholder|9945|example.invalid",
                    raw.decode(),
                    re.I,
                )
                more = grab(p, "#details").decode()
                assert title in more and not re.search(
                    "9945|Private picture|example.invalid", more
                )
                assert p.evaluate("document.documentElement.scrollWidth") <= w
                assert p.locator("#list .result").count() == 24
                p.click("#next")
                assert p.locator("#pageInfo").text_content().startswith("25")
                p.fill("#search", "PRIVATE")
                assert p.locator("#list .result").count() == 3
                p.locator("#filters button[data-key=found]").click()
                assert p.locator("#list .result").count() == 1
                p.click("#clear")
                assert not p.locator("#list .result").count() and not p.input_value(
                    "#search"
                )
                assert title not in p.locator("body").inner_text()
                p.locator("#input-current").set_input_files(docs)
                p.click("#run")
                p.click("#clear")
                p.wait_for_timeout(290)
                assert not p.locator("#report").is_visible()
        assert not errs and not remote, (errs, remote)
        with TemporaryDirectory() as folder:
            copy = Path(folder, "saved copy.html")
            copy.write_bytes(orig.read_bytes())
            p.goto(copy.as_uri() + "#one")
            wait(p, "#inspect:enabled")
            assert p.locator("#single").get_attribute("aria-pressed") == "true"
            assert (
                p.locator("#language")
                .get_attribute("href")
                .startswith("https://tryu-ai.github.io/")
            )
            assert p.locator("#save").get_attribute("href") == copy.as_uri()
            assert grab(p, "#sampleZip") == (root / "example.zip").read_bytes()
            assert not remote and not errs, (remote, errs)
        print(engine, browser.version, lang, w, "passed")
    finally:
        ctx.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        for engine in ["chromium", "firefox", "webkit"]:
            channel = (
                os.environ.get("CHROMIUM_CHANNEL") if engine == "chromium" else None
            )
            b = getattr(pw, engine).launch(channel=channel)
            try:
                for width, language in [(1200, "en"), (390, "zh")]:
                    scenario(b, engine, language, width, True)
            finally:
                b.close()
