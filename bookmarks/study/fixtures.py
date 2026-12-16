# SPDX-License-Identifier: Apache-2.0
"""Synthetic bookmark cases only. All links use reserved example domains."""

from html import escape
from pathlib import Path
from typing import NamedTuple

HERE = Path(__file__).resolve().parent


class Mark(NamedTuple):
    folder: tuple[str, ...]
    name: str
    url: str


def starter():
    a = ("Studio", "Field notes")
    b = ("Studio", "Workshop")
    c = ("Off days",)
    return [
        Mark(a, "Bird map", "https://example.org/map?day=2&trail=west"),
        Mark(a, "Snow", "https://example.net/季节/冬#雪"),
        Mark(a, "Lens guide", "https://example.com/kit#lens"),
        Mark(b, "Shared map", "https://example.org/map?day=2&trail=west"),
        Mark(b, "Body guide", "https://example.com/kit#body"),
        Mark(b, "Wood & glass", "https://example.net/design(v2)/"),
        Mark(c, "Read later", "https://example.net/reading"),
        Mark(c, "Next train", "https://example.org/train?at=18:20"),
    ]


def series():
    before = starter()
    after = [
        before[0],
        before[1],
        Mark(before[2].folder, "Lens guide", "https://example.com/kit"),
        Mark(before[3].folder, "Checklist", "https://example.org/pack"),
        before[4],
        before[5]._replace(name="Design notes"),
        before[6]._replace(folder=("Studio", "Workshop")),
        before[7],
    ]
    return before, after


def suite():
    x, y = series()
    yield "starter", x, y
    seeds = [
        "https://EXAMPLE.org:443/list#tab",
        "https://example.net/archive?lang=zh&ref=index#章",
        "http://example.com:80",
        "https://example.net/path%2Fto%2Fa",
        "https://example.com/read#A",
        "https://example.com/read#B",
        "https://example.org/k?q=a+b",
        "https://example.org/k?q=a%20b",
        "https://example.com/search?q=m&n=two#intro",
        "https://example.org/hello",
        "https://example.org/hello/",
        "https://example.com/设计/版式#栅格",
        "https://xn--bcher-kva.example.com/one",
        "https://example.net/a(test)/a(b)",
        "https://example.net/abc?utm_source=paper",
        "https://example.org/doc?part=1&day=2",
        "https://example.org/doc?day=2&part=1",
        "https://example.org/with%20space",
        "https://example.org/with%2520space",
        "https://example.org/hello#top",
    ]
    sample = [
        Mark(
            ("Notes & drafts", "Volume " + str(i // 5 + 1)),
            f"Item {i + 1} · 一 < 二",
            u,
        )
        for i, u in enumerate(seeds)
    ]
    yield "clean", sample, sample
    repeats = [
        p._replace(folder=("Gallery", str(n + 1))) for n in range(6) for p in sample
    ]
    edits = [
        p._replace(url=f"https://example.net/new/{i}") if i % 7 == 0 else p
        for i, p in enumerate(repeats)
    ]
    yield "repeated", repeats, edits
    yield (
        "moved",
        sample,
        [p._replace(folder=("Incoming",), name=p.name + " *") for p in sample],
    )
    yield "flattened", repeats, [p._replace(folder=("Everything",)) for p in repeats]
    yield "anchors", sample, [p._replace(url=p.url.split("#")[0]) for p in sample]
    yield "queries", sample, [p._replace(url=p.url.split("?")[0]) for p in sample]
    yield "all_here_twice", sample, sample * 2


def html(items):
    before = ()
    rows = [
        "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
        '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
        "<TITLE>Bookmarks</TITLE>",
        "<H1>Bookmarks</H1>",
        "<DL><p>",
    ]
    for folders, title, url in items:
        common = 0
        for x, y in zip(folders, before):
            if x != y:
                break
            common += 1
        for _ in range(len(before) - common):
            rows.append("</DL><p>")
        for folder in folders[common:]:
            rows.extend(["<DT><H3>" + escape(folder) + "</H3>", "<DL><p>"])
        rows.append(f'<DT><A HREF="{escape(url)}">{escape(title)}</A>')
        before = folders
    rows.extend(["</DL><p>"] * (len(before) + 1))
    return "\n".join(rows) + "\n"


def markdown(items):
    rows = []
    before = ()
    for folders, title, url in items:
        common = 0
        for x, y in zip(folders, before):
            if x != y:
                break
            common += 1
        for n, folder in enumerate(folders[common:], common + 1):
            if rows:
                rows.append("")
            rows.append("#" * n + " " + folder)
        rows.append(f"- [{title}]({url})")
        before = folders
    return "\n".join(rows) + "\n"


if __name__ == "__main__":
    folder = HERE.parent / "sample"
    folder.mkdir(exist_ok=True)
    a, b = series()
    (folder / "trip.md").write_text(markdown(a), encoding="utf-8")
    (folder / "trip.html").write_text(html(a), encoding="utf-8")
    (folder / "arrival.html").write_text(html(b), encoding="utf-8")
