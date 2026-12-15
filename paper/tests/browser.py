"""Offline smoke tests. Run from a checkout with Playwright and current browsers."""

import io
import json
from pathlib import Path
import tempfile
import zipfile
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
demo = root / "demo"


def fetch(page, selector):
    with page.expect_download(timeout=15000) as saved:
        page.locator(selector).first.click()
    return Path(saved.value.path()).read_bytes()


def act(page, button="#run", error=False):
    before = page.evaluate("()=>document.querySelector('#results').hidden")
    if not before:
        page.evaluate(
            """()=>{document.querySelector('#report-title').textContent='OLD'}"""
        )
    page.locator(button).click()
    page.wait_for_function(
        """()=>document.querySelector('#problem').textContent||(!document.querySelector('#results').hidden&&document.querySelector('#report-title').textContent!=='OLD')""",
        timeout=15000,
    )
    note = page.locator("#problem").text_content()
    if error:
        assert note and page.locator("#results").is_hidden()
        return
    assert not note, note
    assert page.locator("#report-title").is_visible()
    assert page.evaluate(
        "()=>document.documentElement.scrollWidth<=window.innerWidth+1"
    )


def check_archive(page, button, stem):
    with zipfile.ZipFile(io.BytesIO(fetch(page, button))) as z:
        assert set(z.namelist()) == set(stem)
        for name in stem:
            assert z.read(name) == (demo / name).read_bytes()


def scenario(browser, lang, width, base=None):
    # Permissions are unnecessary. For tests, writes are diverted to this tab.
    c = browser.new_context(
        offline=base is None, viewport={"width": width, "height": 810}
    )
    c.add_init_script(
        """Object.defineProperty(navigator, 'clipboard', {value:{writeText:async s=>{window.copied=s}}})"""
    )
    p = c.new_page()
    p.set_default_timeout(13000)
    path = "zh/" if lang == "zh" else ""
    addr = base + path if base else (root / path / "index.html").as_uri()
    requests = []
    errors = []
    p.on(
        "request",
        lambda req: (
            requests.append(req.url)
            if req.url.startswith(("https:", "http:"))
            else None
        ),
    )
    p.on("pageerror", lambda e: errors.append(str(e)[:180]))
    p.on(
        "console",
        lambda msg: errors.append(msg.text[:180]) if msg.type == "error" else None,
    )
    p.goto(addr, wait_until="load")
    assert p.locator("#hint").text_content()
    c.set_offline(True)
    assert "14" in p.locator("#stored").text_content()
    p.locator("#clear").click()
    act(p, error=True)
    for key in ["clash", "legacy", "alt", "both"]:
        p.click('[data-choice="' + key + '"]')
        assert fetch(p, "#down-example") == (demo / (key + ".pdf")).read_bytes()
        act(p, "#example")
        assert len(p.locator(".item").all()) == 2
        assert (
            p.locator("#stored").text_content()
            in p.locator(".item").last.text_content()
        )
        counts = json.loads(fetch(p, ".exports button:first-child"))
        assert counts["source"]["longTextDiffersFromImageAlt"] == int(key == "clash")
        assert counts["filenameLike"] == int(key == "legacy")
    check_archive(p, "#cards", ["arch.pdf", "steps.pdf"])
    check_archive(
        p,
        "#bundle",
        [
            k + s
            for k in ("legacy", "clash", "both", "alt", "bridge")
            for s in (".pdf", ".tex")
        ],
    )
    act(p, "#showKeep")
    assert json.loads(fetch(p, ".exports button:first-child"))["delta"]["retained"] == 2
    act(p, "#showPartial")
    partial = json.loads(fetch(p, ".exports button:first-child"))
    assert (
        partial["current"]["withoutChildren"] == 1
        and partial["current"]["figureNodes"] == 2
    )
    assert (
        partial["delta"]["added"]
        == partial["delta"]["removed"]
        == partial["delta"]["retained"]
        == 1
    )
    act(p, "#showFlat")
    s = json.loads(fetch(p, ".exports button:first-child"))
    assert s["delta"]["removed"] == 2 and not s["delta"]["treesInBoth"]
    assert fetch(p, "#summary button.text") == (demo / "flat.pdf").read_bytes()
    p.click("#clear")
    p.set_input_files("#current", demo / "kept.pdf")
    p.set_input_files("#refs", [demo / "arch.pdf", demo / "steps.pdf"])
    act(p)
    assert json.loads(fetch(p, ".exports button:first-child"))["delta"]["retained"] == 2
    p.set_input_files("#current", demo / "flat.pdf")
    act(p)
    assert p.locator(".delta").count() == 1 and p.locator(".item").count() == 2
    p.check("#pair")
    act(p)
    assert p.locator(".item").count() == 2
    p.click("#clear")
    p.set_input_files(
        "#current",
        {"name": "broken.pdf", "mimeType": "application/pdf", "buffer": b"not a pdf"},
    )
    act(p, error=True)
    p.click("#clear")
    p.click("#tex-settings summary")
    synthetic = "Unshared-1037-ABC"
    test = (
        r"\begin{figure}\Description{" + synthetic + r" <span>plain</span>}\end{figure}"
    )
    p.fill("#paste", test)
    act(p)
    assert (
        len(p.locator(".item").all()) == 1 and p.locator(".reading span").count() == 0
    )
    assert synthetic in p.locator(".reading").text_content()
    p.locator(".copy button").first.click()
    assert synthetic in p.evaluate("window.copied")
    assert synthetic.encode() not in fetch(p, ".exports button:first-child")
    assert synthetic.encode() in fetch(p, ".exports button:nth-child(2)")
    p.set_input_files("#sources", demo / "both.tex")
    act(p, error=True)
    p.fill("#paste", "")
    p.set_input_files("#current", demo / "clash.pdf")
    act(p)
    assert (
        json.loads(fetch(p, ".exports button:first-child"))["source"][
            "longTextUnmatched"
        ]
        == 1
    )
    p.click("#clear")
    with tempfile.TemporaryDirectory() as folder:
        f = Path(folder)
        m = f / "project"
        m.mkdir()
        (m / "stages").mkdir()
        (m / "main.tex").write_text(
            r"\documentclass{article}\begin{document}\input{stages/more}\end{document}"
        )
        (m / "stages" / "more.tex").write_text(test * 19)
        (m / "skip.bin").write_bytes(b"\0\0\0")
        p.set_input_files("#folder", m)
        act(p)
        assert p.locator("#master option").count() == 3
        assert p.locator(".item").count() == 18
        p.locator("#review button.outline").last.click()
        assert p.locator(".item").count() == 19
        p.fill(".query", "no-such-row")
        assert not p.locator(".item").count()
        p.fill(".query", synthetic)
        assert p.locator(".item").count() == 18
        saved = fetch(p, "#offline")
        assert synthetic.encode() not in saved and b"stages/more" not in saved
        target = f / "saved.html"
        target.write_bytes(saved)
        p.click("#clear")
        assert not p.locator(".item").count() and not p.input_value("#paste")
        p.goto(target.as_uri())
        act(p, "#showKeep")
        assert (
            json.loads(fetch(p, ".exports button:first-child"))["delta"]["retained"]
            == 2
        )
        assert not errors, errors[:2]
        assert requests == ([addr] if base else []), requests[:3]
    c.close()


if __name__ == "__main__":
    if not __debug__:
        raise ValueError("Run with assertions enabled")
    with sync_playwright() as pw:
        for name, kind in (
            ("chrome", pw.chromium),
            ("firefox", pw.firefox),
            ("webkit", pw.webkit),
        ):
            browser = kind.launch(channel="chrome" if name == "chrome" else None)
            for lang, width in [("en", 1180), ("zh", 390)]:
                scenario(browser, lang, width)
                print(name, browser.version, lang, width, "ok", flush=True)
            browser.close()
