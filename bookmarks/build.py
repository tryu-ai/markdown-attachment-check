# SPDX-License-Identifier: Apache-2.0
"""Generate independently verifiable offline pages."""

from pathlib import Path
import json
import re
import argparse
from html import escape
from hashlib import sha256
from base64 import b64encode

HERE = Path(__file__).resolve().parent
SITE = "https://tryu-ai.github.io/markdown-attachment-check/"
WEB = SITE + "bookmarks/"
REPO = "https://github.com/tryu-ai/markdown-attachment-check/tree/main/bookmarks"


def read(name):
    return (HERE / name).read_text(encoding="utf8")


def js(item):
    return (
        json.dumps(item, ensure_ascii=False, separators=(",", ":"))
        .replace("<", "\\u003c")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


def page(zh):
    shell = re.sub(
        r"\[\[(.*?)\|(.*?)\]\]",
        lambda m: m.group(1 if zh else 2),
        read("src/page.html"),
    )
    assert "[[" not in shell
    parts = dict(
        lang="zh-Hans" if zh else "en",
        site=SITE + ("zh/" if zh else ""),
        web=WEB,
        url=WEB + ("zh/" if zh else ""),
        other=WEB + ("" if zh else "zh/"),
        repo=REPO,
        title="只补漏掉的书签 · Bring the Rest"
        if zh
        else "Bring the Rest · Compare bookmarks and recover only the gaps",
        description="比较原列表与新浏览器导出的书签，找出少存的副本，单独补回。支持 Markdown、网址列表和书签 HTML。本机处理。"
        if zh
        else "Compare your original list with the bookmarks saved by another browser. Restore only missing links and copies. Bookmarks HTML, Markdown and URL lists. Works offline.",
        cover="cover-zh.png" if zh else "cover.png",
        css=read("src/look.css"),
        license=escape(read("NOTICE") + "\n" + read("../LICENSE")),
    )
    for k, v in parts.items():
        shell = shell.replace("%" + k + "%", v)
    assert re.findall(r"%[a-z]+%", shell) == ["%hash%", "%script%"]
    fixture = {"a": read("sample/trip.md"), "b": read("sample/arrival.html")}
    worker = read("src/rest.js") + "\n;\n" + read("src/worker.js")
    script = (
        '"use strict";\nconst FIXTURE='
        + js(fixture)
        + ", WORKER="
        + js(worker)
        + ", SHELL="
        + js(shell)
        + ";\n"
        + read("src/ui.js")
    )
    assert "</script" not in script.lower()
    return (
        shell.replace("%hash%", b64encode(sha256(script.encode()).digest()).decode())
        .replace("%script%", script)
        .encode()
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--check", action="store_true")
    args = cli.parse_args()
    for zh in (False, True):
        result = page(zh)
        p = HERE / ("zh/index.html" if zh else "index.html")
        if args.check:
            if result != p.read_bytes():
                raise SystemExit("Page needs a rebuild")
        else:
            p.parent.mkdir(exist_ok=True)
            p.write_bytes(result)
        print(p.relative_to(HERE), len(result), sha256(result).hexdigest()[:12])
