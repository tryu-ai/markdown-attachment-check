"""Optional second count using markdown-it-py 4.0.0. Supply an unmodified tree."""

from collections import Counter, defaultdict
import hashlib
import json
import os
import posixpath
import re
import sys
import unicodedata
from pathlib import Path
from urllib.parse import unquote
from markdown_it import MarkdownIt

SKIP = set(
    "vendor third-party third_party node_modules dependencies build dist out target venv cache __pycache__ _build _site".split()
)
IMAGE = re.compile(r"\.(?:png|jpg|jpeg|svg|webp|avif|bmp|gif|heic|tif|tiff)$", re.I)
NOTE = re.compile(r"\.(?:md|markdown)$", re.I)
DB = json.loads(Path(__file__).with_name("results.json").read_text(encoding="utf-8"))
PARSER = MarkdownIt("commonmark", {"maxNesting": 100})


def allowed(name):
    return not name.startswith(".") and name != "__MACOSX" and name.lower() not in SKIP


def key(name):
    return name.encode("utf-16-be")


def line(a, b):
    return json.dumps([a, b], ensure_ascii=False, separators=(",", ":")) + "\n"


def read_tree(root):
    files = {}
    for d, dirs, names in os.walk(root, followlinks=False):
        dirs[:] = [x for x in dirs if allowed(x)]
        for n in names:
            f = Path(d) / n
            if (
                not allowed(n)
                or f.is_symlink()
                or not (NOTE.search(n) or IMAGE.search(n))
            ):
                continue
            rel = unicodedata.normalize("NFC", f.relative_to(root).as_posix())
            if rel in files:
                raise ValueError("Normalized names overlap")
            files[rel] = f
    return files


def targets(note, body, assets):
    md = body.replace("\r\n", "\n").replace("\r", "\n")
    md = re.sub(
        r"\A---[ \t]*\n(?:.*?\n)?(?:\.\.\.|---)[ \t]*(?:\n|$)",
        "",
        md,
        count=1,
        flags=re.S,
    )
    for block in PARSER.parse(md):
        for token in block.children or ():
            if token.type not in ("image", "link_open"):
                continue
            raw = token.attrGet("src" if token.type == "image" else "href") or ""
            if re.match(r"^(?:[a-zA-Z][\w+.-]*:|[/\\])", raw):
                continue
            dest = unquote(re.split("[?#]", raw, maxsplit=1)[0])
            rel = posixpath.normpath(posixpath.join(posixpath.dirname(note), dest))
            if rel in assets:
                yield rel


def check(root):
    files = read_tree(root)
    index = hashlib.sha256()
    assets = {}
    for n in sorted(files, key=key):
        digest = hashlib.sha256(files[n].read_bytes()).hexdigest()
        index.update(line(n, digest).encode("utf-8"))
        if IMAGE.search(n):
            assets[n] = digest
    hit = [x for x in DB if x["result"]["manifest"] == index.hexdigest()]
    if len(hit) != 1:
        raise ValueError("Tree does not match a pinned input")
    expected = hit[0]["result"]
    refs = []
    all_names = defaultdict(Counter)
    grouped = defaultdict(Counter)
    for n, f in files.items():
        if not NOTE.search(n):
            continue
        group = n.split("/")[1] if n.startswith("translations/") else "original"
        for p in targets(n, f.read_bytes().decode("utf-8-sig"), assets):
            refs.append(line(n, p))
            name = posixpath.basename(p)
            all_names[name][assets[p]] += 1
            grouped[group, name][assets[p]] += 1

    def minimum(groups):
        return len(refs) - sum(max(v.values()) for v in groups.values())

    got = dict(
        matched=len(refs),
        onePerName=minimum(all_names),
        onePerNamePerGroup=minimum(grouped),
        referenceManifest=hashlib.sha256(
            "".join(sorted(refs, key=key)).encode("utf-8")
        ).hexdigest(),
    )
    for k, v in got.items():
        if v != expected[k]:
            raise ValueError(f"{k} does not match the recorded result")
    print(hit[0]["name"], json.dumps(got), flush=True)


if __name__ == "__main__":
    if not sys.argv[1:]:
        raise SystemExit("Usage: python study/independent.py FOLDER ...")
    for name in sys.argv[1:]:
        check(Path(name))
