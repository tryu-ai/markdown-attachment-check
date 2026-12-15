"""Compare the visual pages and the stored /Figure alternatives in controlled files.

Only this file's own inputs are compiled. Requires the pinned TeX Live acmart 2.22
class, LuaLaTeX, pdfLaTeX, Poppler pdftoppm and pypdf. Outputs JSON to stdout.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from pypdf import PdfReader


def sha(buf):
    return hashlib.sha256(buf).hexdigest()


CLASS_SHA256 = "240f8f02aeda394e2912b75751d0cbb671f59159001fc09d6bef682093df4f1b"
asset = r"""\documentclass[border=2mm]{standalone}
\begin{document}
\setlength{\unitlength}{1mm}
\begin{picture}(70,20)
\put(0,0){\rule{10mm}{10mm}}
\put(60,0){\rule{10mm}{10mm}}
\put(10,9){\rule{50mm}{1mm}}
\put(10,13){\makebox(50,5){40 m}}
\end{picture}
\end{document}
"""
start = r"""\documentclass[sigconf,nonacm]{acmart}
\title{A short walk}
\author{Example}
\affiliation{\institution{Example}\city{Sample}\country{Canada}}
\begin{document}
\maketitle
\section{The path}
The path crosses the valley.
\begin{figure}
\centering
\includegraphics[width=65mm$opts]{bridge.pdf}
\caption{An elevation of the footbridge.}
$descr
\label{fig:view}
\end{figure}
\end{document}
"""
setting = r"\DocumentMetadata{lang=en-US,tagging=on}"
good = "Two piers support a flat deck across a 40 metre gap."
wrong = "Two tall pylons hold up a curved deck 14 metres long."
cases = {
    "none": ("", ""),
    "legacy": ("", good),
    "alt": (good, ""),
    "both": (good, good),
    "clash": (wrong, good),
    "stale": (wrong, wrong),
    "empty": ("", " "),
}


def content(case, on):
    a, b = cases[case]
    return (setting + "\n" if on else "") + start.replace(
        "$opts", ",alt={" + a + "}" if a else ""
    ).replace("$descr", r"\Description{" + b + "}" if b else "%")


def scan(p):
    d = PdfReader(p)
    root = d.root_object.get("/StructTreeRoot")
    if not root:
        return [len(d.pages), False, []]
    from pypdf.generic import ArrayObject, DictionaryObject

    seen = set()

    def walk(x):
        x = x.get_object() if hasattr(x, "get_object") else x
        if isinstance(x, ArrayObject):
            for z in x:
                yield from walk(z)
        elif isinstance(x, DictionaryObject):
            if id(x) in seen:
                return
            seen.add(id(x))
            if x.get("/S") == "/Figure" or "/Alt" in x:
                yield [str(x.get("/S")), str(x.get("/Alt", ""))]
            yield from walk(x.get("/K"))

    return [len(d.pages), True, list(walk(root))]


def build(exe, work, stem):
    env = {
        **os.environ,
        "SOURCE_DATE_EPOCH": "1767225600",
        "FORCE_SOURCE_DATE": "1",
        "TZ": "UTC",
    }
    run = subprocess.run(
        [
            exe,
            "-recorder",
            "-no-shell-escape",
            "-interaction=nonstopmode",
            "-halt-on-error",
            stem + ".tex",
        ],
        cwd=work,
        env=env,
        capture_output=True,
        timeout=120,
    )
    if run.returncode:
        raise RuntimeError(run.stdout.decode(errors="replace")[-540:])


def trial(engine, on, base, dist, samples):
    rows = []
    render = None
    for name in cases:
        with tempfile.TemporaryDirectory() as temp:
            work = Path(temp).resolve()
            shutil.copyfile(base / "bridge.pdf", work / "bridge.pdf")
            (work / "acmart.cls").write_bytes(dist)
            src = content(name, on).encode("ascii")
            (work / "main.tex").write_bytes(src)
            for _ in range(2):
                build(engine, work, "main")
            files = (work / "main.fls").read_text(errors="replace").splitlines()
            used = [
                (work / x[6:]).resolve()
                for x in files
                if x.startswith("INPUT ") and x.endswith("acmart.cls")
            ]
            assert used and all(p == work / "acmart.cls" for p in used)
            log = (work / "main.log").read_text(errors="replace")
            assert "v2.22 Typesetting" in log
            class_note = log.count("A possible image without description")
            tag_note = log.count("Alternative text for graphic is missing")
            target = work / "main.pdf"
            pages, structured, values = scan(target)
            assert pages <= 3
            assert structured == on
            assert not on or len(values) == 1 and values[0][0] == "/Figure"
            # Running without a page range returns all pages, including blank pages.
            rendered = []
            for i in range(1, pages + 1):
                page = subprocess.check_output(
                    ["pdftoppm", "-r", "115", "-f", str(i), "-l", str(i), str(target)],
                    timeout=45,
                )
                assert page.startswith(b"P6\n")
                rendered.append(page)
            if render is None:
                render = rendered
            assert render == rendered, f"Pixel mismatch {engine} {on} {name}"
            rows.append(
                dict(
                    case=name,
                    source=sha(src),
                    pages=pages,
                    structure=structured,
                    figureAlt=[x[1] for x in values],
                    classWarning=class_note,
                    tagWarning=tag_note,
                )
            )
            if (
                samples is not None
                and engine == "lualatex"
                and on
                and name in ("both", "clash", "legacy", "alt")
            ):
                shutil.copyfile(target, samples / (name + ".pdf"))
                shutil.copyfile(work / "main.tex", samples / (name + ".tex"))
    return dict(
        engine=engine,
        tagging=on,
        dpi=115,
        renderedPages=[sha(b) for b in render],
        rows=rows,
    )


def main():
    if not __debug__:
        raise RuntimeError("Python assertions are required")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--class-file",
        type=Path,
        help="Unmodified acmart.cls from the pinned 2.22 release",
    )
    parser.add_argument(
        "--examples", type=Path, help="Write four example pairs to a new directory"
    )
    parser.add_argument(
        "--verify",
        action="store_true",
        help="Compare warnings, source hash, PDF structure, page count and descriptions",
    )
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as td:
        base = Path(td).resolve()
        cls = args.class_file
        if not cls:
            cls = Path(
                subprocess.check_output(["kpsewhich", "acmart.cls"], cwd=base)
                .decode()
                .strip()
            )
        dist = cls.read_bytes()
        if sha(dist) != CLASS_SHA256:
            raise ValueError("Use the pinned acmart 2.22 class")
        (base / "bridge.tex").write_text(asset, encoding="ascii")
        build("pdflatex", base, "bridge")
        if args.examples is not None:
            args.examples.mkdir(exist_ok=False)
            for name in ("bridge.pdf", "bridge.tex"):
                shutil.copyfile(base / name, args.examples / name)
        report = dict(
            classSHA256=sha(dist),
            poppler=subprocess.check_output(
                ["pdftoppm", "-v"], stderr=subprocess.STDOUT
            )
            .decode()
            .splitlines()[0],
            results=[
                trial(engine, on, base, dist, args.examples)
                for engine in ("lualatex", "pdflatex")
                for on in (True, False)
            ],
        )
    if args.verify:
        expected = json.loads(Path(__file__).with_name("tags.json").read_text())
        for now, then in zip(report["results"], expected["results"], strict=True):
            assert now["engine"] == then["engine"] and now["tagging"] == then["tagging"]
            # Fonts and renderers vary. Byte-identical rendering is checked within each run above.
            assert now["rows"] == then["rows"]
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
