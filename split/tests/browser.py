"""Exercise real files, privacy and the example archives with Playwright. Starts no server."""

from pathlib import Path
from io import BytesIO
from zipfile import ZipFile
import argparse
import json
import re
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def doc(name="catalog", tag="DEMO-on-device"):
    return dict(
        name=tag + ".pdf",
        mimeType="application/pdf",
        buffer=(ROOT / "demo" / (name + ".pdf")).read_bytes(),
    )


def run(pw, engine, lang, remote, channel):
    browser = getattr(pw, engine).launch(
        channel=channel if engine == "chromium" else None
    )
    ctx = browser.new_context(
        viewport={"width": 1280, "height": 904}, offline=not remote
    )
    p = ctx.new_page()
    p.set_default_timeout(10500)
    events = []
    errors = []
    p.on(
        "request",
        lambda req: events.append(req.url) if req.url.startswith("http") else None,
    )
    p.on("pageerror", lambda e: errors.append(str(e)[:180]))
    p.on(
        "console", lambda c: errors.append(c.text[:180]) if c.type == "error" else None
    )
    tail = "zh/" if lang == "zh" else ""
    url = (
        remote.rstrip("/") + "/" + tail
        if remote
        else (ROOT / tail / "index.html").as_uri()
    )
    p.goto(url)

    def loc(n):
        return p.locator("#" + n)

    def click(n):
        return loc(n).click()

    def text(n):
        return loc(n).text_content()

    def show(n):
        return loc(n).is_visible()

    expect(loc("judgment")).not_to_have_text("")
    assert len(events) == int(bool(remote)), events
    assert show("offline") == bool(remote)
    if remote:
        with p.expect_download() as save:
            click("offline")
        assert (
            save.value.path().read_bytes() == (ROOT / tail / "index.html").read_bytes()
        )
        ctx.set_offline(True)
    initial = len(events)

    def layout(width):
        p.set_viewport_size({"width": width, "height": 880})
        body, main, inner = p.evaluate(
            "()=>[document.body.scrollWidth,document.querySelector('main').scrollWidth,innerWidth]"
        )
        assert max(body, main) <= inner, (lang, width, body, main, inner)

    def ready():
        expect(p.locator("#report:visible,#error:visible")).to_be_visible()
        assert not show("error"), (engine, text("error"), errors[:2])

    def download():
        with p.expect_download() as got:
            click("saveResult")
        s = got.value.path().read_text(encoding="utf-8")
        assert not re.search(
            r"DEMO-on-device|fern|poppy|\.txt|\.pdf|[a-f0-9]{64}", s
        ), s[:100]
        return json.loads(s)

    for w in [1280, 950, 820, 665, 390, 320]:
        layout(w)
    layout(1080)
    for choice, counts in [
        ("copy", [2, 2, 2, 2]),
        ("drop", [2, 0, 0, 0]),
        ("pin", [2, 2, 2, 0]),
    ]:
        p.locator(f'[data-choice="{choice}"]').click()
        with p.expect_download() as saved:
            click("saveSample")
        files = saved.value.path().read_bytes()
        with ZipFile(BytesIO(files)) as z:
            assert set(z.namelist()) == {"original.pdf", "fern.pdf", "poppy.pdf"}
            label = "page" if choice == "pin" else "catalog"
            assert z.read("original.pdf") == doc(label)["buffer"]
            for j, name in enumerate(["fern.pdf", "poppy.pdf"], 1):
                assert z.read(name) == doc(f"{choice}-{j}")["buffer"]
        click("checkSample")
        ready()
        assert [
            int(n) for n in loc("stats").locator("strong").all_text_contents()
        ] == counts
        result = download()
        assert result["summary"]["absent"] == ([1, 2] if choice == "drop" else [])
        assert not result["summary"]["partial"]
        assert result["files"][0]["pages"] == 2
        layout(320)
        layout(948)
    click("clear")
    assert not show("report")
    click("run")
    expect(loc("error")).to_be_visible()
    loc("outFiles").set_input_files(
        [doc("renamed", "DEMO-on-device\t1"), doc("edited", "DEMO-on-device-2")]
    )
    loc("source").set_input_files(doc("first"))
    click("run")
    ready()
    assert "DEMO-on-device" not in text("report") and "fern.txt" not in text("report")
    result = download()
    assert result["summary"]["sameName"] == [{"alias": 1, "ids": [1, 2]}]
    assert result["summary"]["multipleNames"] == [1]
    click("showNames")
    assert "DEMO-on-device" in text("report") and "fern.txt" in text("report")
    assert download() == result
    click("lang")
    assert download() == result
    assert p.locator("html").get_attribute("lang") == (
        "en" if lang == "zh" else "zh-Hans"
    )
    click("lang")
    click("showNames")
    assert "DEMO-on-device" not in text("report")
    layout(320)
    layout(1030)
    click("removeSource")
    assert not show("report") and not show("removeSource")
    click("run")
    ready()
    assert not download()["source"]
    click("clear")
    assert "DEMO-on-device" not in p.locator("body").inner_text()
    bad = doc()
    bad["buffer"] = b"Not a pdf"
    loc("outFiles").set_input_files([bad, doc("empty", "zero"), doc("dual", "overlap")])
    click("run")
    ready()
    summary = download()["summary"]
    assert (
        summary["partial"] == [1, 2]
        and summary["unique"] == 2
        and not summary["repeated"]
    ), summary
    click("clear")
    # Many valid short PDFs to exercise cancellation and late worker messages.
    loc("outFiles").set_input_files([doc("dual", "item" + str(i)) for i in range(50)])
    p.evaluate(
        "()=>{document.querySelector('#run').click();document.querySelector('#stop').click()}"
    )
    assert not show("busy") and not show("report")
    loc("outFiles").set_input_files(doc("copy-1"))
    click("run")
    ready()
    assert download()["summary"]["outputs"] == 1
    assert not p.evaluate(
        "()=>{try{return !!(localStorage.length||sessionStorage.length)}catch{return false}}"
    )
    assert not errors, errors[:2]
    assert len(events) == initial, events[:3]
    browser.close()
    print(engine, lang, "passed", flush=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument(
        "--url",
        help="Optional deployed URL ending at split/, to verify before disconnecting",
    )
    cli.add_argument(
        "--engine", choices=["chromium", "firefox", "webkit"], action="append"
    )
    cli.add_argument("--channel", help="Use chrome to test with installed Chrome")
    args = cli.parse_args()
    with sync_playwright() as pw:
        for engine in args.engine or ["chromium", "firefox", "webkit"]:
            for lang in ["zh", "en"]:
                run(pw, engine, lang, args.url, args.channel)
