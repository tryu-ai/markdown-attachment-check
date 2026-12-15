"""Compile the 54 fixed, original examples. No user-supplied manuscript is run.

Run with a trusted local TeX Live installation and a copy of a supported
acmart release (or its default installed version). Write a JSON report to stdout.
Python 3.10+ and TeX Live required. The checker itself needs neither.
"""

import argparse
import concurrent.futures
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

CLASSES = {
    "6895475b24fe526c12831f5cc1d16f37218ce5d65161f811dde4bce8dc4551b9": "2.16",
    "240f8f02aeda394e2912b75751d0cbb671f59159001fc09d6bef682093df4f1b": "2.22",
}
ELEMENTS = ("figure", "figure*", "teaserfigure", "appendix", "table", "table*")
CASES = (
    "omitted",
    "empty",
    "spaces",
    "comment",
    "short-only",
    "todo",
    "caption",
    "description",
    "both",
)


def sha(b):
    return hashlib.sha256(b).hexdigest()


def command(which, table):
    caption = (
        "Measurements at two points." if table else "An elevation of the footbridge."
    )
    long = (
        "The two piers are 8 metres high and 40 metres apart."
        if table
        else "Two square piers support a flat deck across a 40 metre gap."
    )
    short = "Two measures." if table else "A flat bridge."
    text = {
        "omitted": "%",
        "empty": r"\Description{}",
        "spaces": r"\Description{   }",
        "comment": "\\Description{% write later\n}",
        "short-only": r"\Description[" + short + "]{}",
        "todo": r"\Description{TODO}",
        "caption": r"\Description{" + caption + "}",
        "description": r"\Description{" + long + "}",
        "both": r"\Description[" + short + "]{" + long + "}",
    }[which]
    return "\\caption{" + caption + "}\n", text


def source(kind, which):
    table = kind.startswith("table")
    element = "figure" if kind == "appendix" else kind
    start = r"""\documentclass[sigconf,nonacm]{acmart}
\title{The footbridge}
\author{Example}
\affiliation{\institution{Example}\city{Sample}\country{Canada}}
\begin{document}
"""
    intro = "\\maketitle\n\\section{A short walk}\nThe path crosses a river.\n"
    picture = r"""\setlength{\unitlength}{1mm}
\begin{picture}(58,14)
\put(0,0){\rule{8mm}{8mm}}
\put(48,0){\rule{8mm}{8mm}}
\put(8,7){\rule{40mm}{1mm}}
\end{picture}
"""
    cells = r"""\begin{tabular}{lr}
Feature & Metres\\
Height & 8\\
Gap & 40\\
\end{tabular}
"""
    cap, alt = command(which, table)
    block = (
        "\\begin{"
        + element
        + "}\n\\centering\n"
        + (cap + cells if table else picture + cap)
        + alt
        + "\n\\label{item:bridge}\n\\end{"
        + element
        + "}\n"
    )
    if kind == "teaserfigure":
        body = block + intro
    else:
        body = (
            intro
            + ("\\appendix\n\\section{Field notes}\n" if kind == "appendix" else "")
            + block
        )
    return start + body + "\\end{document}\n"


def installed_class(folder):
    result = subprocess.run(
        ["kpsewhich", "acmart.cls"], cwd=folder, check=True, capture_output=True
    )
    return Path(result.stdout.decode().strip())


def test(spec, exe, cls):
    kind, which = spec
    buf = source(kind, which).encode("ascii")
    with TemporaryDirectory(prefix="figure-case-") as tmp:
        work = Path(tmp).resolve()
        (work / "main.tex").write_bytes(buf)
        (work / "acmart.cls").write_bytes(cls)
        for _ in range(2):
            r = subprocess.run(
                [
                    exe,
                    "-no-shell-escape",
                    "-halt-on-error",
                    "-interaction=nonstopmode",
                    "-recorder",
                    "main.tex",
                ],
                cwd=work,
                capture_output=True,
                timeout=85,
            )
            if r.returncode:
                print(r.stdout.decode(errors="replace")[-590:], file=sys.stderr)
                raise RuntimeError(f"Compilation failed for {kind} / {which}")
        log = (work / "main.log").read_text(errors="replace")
        used = (work / "main.fls").read_text(errors="replace")
        paths = [
            (work / q).resolve()
            for q in re.findall("^INPUT (.*acmart[.]cls)$", used, re.M)
        ]
        assert paths and all(p == work / "acmart.cls" for p in paths)
        assert re.search(
            r"Document Class: acmart \d+/\d+/\d+ v"
            + re.escape(CLASSES[sha(cls)])
            + r"\b",
            log,
        )
        assert (work / "main.pdf").read_bytes().startswith(b"%PDF-")
        # Some releases break long headings in the log. Ignore whitespace in the two exact messages.
        flat = re.sub(r"\s+", "", log)
        here = flat.count("Apossibleimagewithoutdescription")
        overall = flat.count("Someimagesmaylackdescriptions")
        if here > 1 or overall > 1:
            raise ValueError("Expected one element")
        return dict(
            element=kind,
            variant=which,
            input=sha(buf),
            itemWarning=here,
            documentWarning=overall,
        )


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--engine", choices=["pdflatex", "lualatex"], default="pdflatex")
    ap.add_argument(
        "--class-file",
        type=Path,
        help="An unmodified acmart.cls from one of the two listed TeX Live releases.",
    )
    ap.add_argument("--jobs", type=int, choices=[1, 2, 3, 4], default=1)
    ap.add_argument(
        "--verify", action="store_true", help="Compare all cases with results.json."
    )
    args = ap.parse_args()
    if not __debug__:
        raise RuntimeError("Python assertions are required.")
    with TemporaryDirectory() as td:
        cls = (args.class_file or installed_class(td)).read_bytes()
        if sha(cls) not in CLASSES:
            raise ValueError(
                "Class file differs from the recorded distribution hashes."
            )
        exe = shutil.which(args.engine)
        version = (
            subprocess.check_output([exe, "--version"], cwd=td).decode().splitlines()[0]
        )
    specs = [(k, c) for k in ELEMENTS for c in CASES]
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as ex:
        rows = list(ex.map(lambda s: test(s, exe, cls), specs))
    report = dict(
        engine=args.engine,
        engineVersion=version,
        acmart=CLASSES[sha(cls)],
        classSHA256=sha(cls),
        cases=rows,
    )
    if args.verify:
        index = json.loads(Path(__file__).with_name("results.json").read_text())
        assert index["cases"] == rows
        assert any(
            q["engine"] == args.engine and q["classSHA256"] == sha(cls)
            for q in index["runs"]
        )
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
