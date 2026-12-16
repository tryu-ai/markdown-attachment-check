# SPDX-License-Identifier: Apache-2.0
"""Check both languages and the self-contained downloads with real browser engines."""

from pathlib import Path
import argparse
import json
import tempfile
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SAMPLE = ROOT / "sample"


def check(engine, browser, locale, site=None, output=None):
    narrow = locale == "zh"
    ctx = browser.new_context(
        offline=site is None,
        accept_downloads=True,
        viewport={"width": 390 if narrow else 1270, "height": 915},
    )
    p = ctx.new_page()
    p.set_default_timeout(7000)
    errors = []
    requests = []
    p.on(
        "request",
        lambda req: (
            requests.append(req.url)
            if req.url.startswith(("http:", "https:"))
            else None
        ),
    )
    p.on("pageerror", lambda err: errors.append(str(err)))
    lang = "zh/" if narrow else ""
    local = ROOT / lang / "index.html"

    def ready():
        try:
            expect(p.locator("#report")).to_be_visible()
        except AssertionError:
            print("Page errors", errors)
            raise

    def check_size():
        assert p.evaluate("document.body.scrollWidth<=innerWidth+1")

    def click(id):
        p.locator("#" + id).click()

    def save(id):
        with p.expect_download() as info:
            click(id)
        return Path(info.value.path()).read_bytes()

    def put(id, data):
        p.locator("#" + id).set_input_files(
            {"name": "UNTOLD-TEST.txt", "mimeType": "text/plain", "buffer": data}
        )

    def has(id, value):
        expect(p.locator("#" + id)).to_contain_text(value)

    p.goto(site.rstrip("/") + "/" + lang if site else local.as_uri())
    ready()
    if site:
        assert len(requests) == 1, requests
        ctx.set_offline(True)
    initial = requests[:]
    assert save("offline") == local.read_bytes()
    assert p.locator("#cards .entry").count() == 2
    assert p.locator("#fromTiles i").count() == 8
    click("repairDemo")
    assert p.locator("#toTiles i").count() == 10
    click("repairDemo")
    for w in (320, 360, 390, 445, 540, 541, 720, 766, 840, 940, 1024, 1270):
        p.set_viewport_size({"width": w, "height": 940})
        check_size()
    p.set_viewport_size({"width": 356 if narrow else 1230, "height": 932})
    assert save("demoA") == (SAMPLE / "trip.md").read_bytes()
    assert save("demoB") == (SAMPLE / "arrival.html").read_bytes()
    counts = json.loads(save("numbers"))
    assert counts["missing"] == 2 and counts["extra"] == 2 and counts["example"] == 1
    gap = save("save")
    assert gap.count(b"<DT><A ") == 2
    assert all(
        name in gap for name in [b"Lens guide", b"Shared map", b"amp;trail=west"]
    )
    if output is not None:
        output.mkdir(parents=True, exist_ok=True)
        (output / (engine + "-" + locale + "-add.html")).write_bytes(gap)
    p.locator("#cards input").first.uncheck()
    has("saveTitle", "1 / 2" if narrow else "1 of 2")
    assert save("save").count(b"<DT><A ") == 1
    click("selectNone")
    expect(p.locator("#save")).to_be_disabled()
    click("selectAll")
    expect(p.locator("#save")).to_be_enabled()
    p.locator("[data-tab=changed]").click()
    has("cards", "Design notes")
    p.locator("[data-tab=extra]").click()
    has("cards", "Checklist")
    p.locator("[data-tab=same]").click()
    has("cards", "Bird map")
    click("start")
    expect(p.locator("#report")).to_be_hidden()
    put("a", (SAMPLE / "trip.md").read_bytes())
    expect(p.locator("#report")).to_be_hidden()
    put("b", (SAMPLE / "arrival.html").read_bytes())
    ready()
    assert save("save") == gap
    data = json.loads(save("numbers"))
    assert data["example"] == 0 and data["fewer"] == 1
    put("b", (SAMPLE / "trip.html").read_bytes())
    expect(p.locator("#save")).to_be_hidden()
    has("result", "都找到了" if narrow else "covered")
    click("single")
    expect(p.locator("#filters")).to_be_hidden()
    ready()
    restored = save("save")
    assert restored == (SAMPLE / "trip.html").read_bytes()
    if output is not None:
        (output / (engine + "-" + locale + "-all.html")).write_bytes(restored)
    private = b"# LOCAL_EXAMPLE\n- [private note](https://example.org/start?q=PRIVATE_VALUE&x=2)\n"
    put("a", private + b"cannot parse this prose\n")
    expect(p.locator("#partial")).to_be_visible()
    expect(p.locator("#save")).to_be_disabled()
    check_size()
    p.check("#okPartial")
    assert b"PRIVATE_VALUE" in save("save")
    assert b"PRIVATE" not in save("numbers")
    assert b"UNTOLD-TEST" not in p.content().encode()
    assert save("offline") == local.read_bytes()
    put("a", b"\xff\xfe")
    expect(p.locator("#fail")).to_be_visible()
    expect(p.locator("#report")).to_be_hidden()
    put("a", private * 28)
    ready()
    expect(p.locator("#pages")).to_be_visible()
    click("next")
    has("page", "2 / 3")
    click("next")
    has("page", "3 / 3")
    expect(p.locator("#cards .entry")).to_have_count(4)
    click("clear")
    has("cards", "Lens guide")
    assert "PRIVATE_VALUE" not in p.content() and "LOCAL_EXAMPLE" not in p.content()
    assert not requests[len(initial) :], requests
    assert not errors, errors
    with tempfile.TemporaryDirectory() as folder:
        offline = Path(folder) / "offline.html"
        offline.write_bytes(save("offline"))
        p.goto(offline.as_uri())
        ready()
        assert save("save") == gap
    assert requests == initial and not errors
    ctx.close()
    print(
        engine,
        locale,
        "12 widths, local files, selections, recovery, private counts and offline reopen passed",
        flush=True,
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--channel")
    cli.add_argument("--site")
    cli.add_argument("--output", type=Path)
    opts = cli.parse_args()
    with sync_playwright() as pw:
        for name in ("chromium", "firefox", "webkit"):
            b = getattr(pw, name).launch(
                **(
                    {"channel": opts.channel}
                    if name == "chromium" and opts.channel
                    else {}
                )
            )
            for locale in ("zh", "en"):
                check(name, b, locale, opts.site, opts.output)
            b.close()
