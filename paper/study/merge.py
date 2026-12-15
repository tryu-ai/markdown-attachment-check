"""Reproduce individual joins of the fixed PDF fixtures in ../demo.

Python 3.10+ and pypdf plus Poppler. pdfunite and PdfWriter always run.
Other backends are opt-in. No documents are downloaded. All page bytes
are compared against the corresponding one-page inputs in this run.
"""

import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

import pypdf
from tags import scan

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "demo"
BOX = (
    "768847238f683568507bf73570a2b6fedcbe58b25c7b4f97fba536ba110b290f"
    "e96ba065aed58629d41fb94857d76bc1978c2f31d294b553c69f287f71ee9600"
)
cases = [
    ["both", "clash"],
    ["clash", "both"],
    ["both", "both"],
    ["both", "legacy"],
    ["bridge", "both", "clash"],
    ["both", "bridge", "clash"],
    ["both", "clash", "bridge"],
    ["bridge", "both"],
    ["both", "alt"],
    ["arch", "steps"],
]


def render(pdf, page):
    ppm = subprocess.check_output(
        ["pdftoppm", "-r", "115", "-f", str(page), "-l", str(page), pdf], timeout=30
    )
    assert ppm.startswith(b"P6\n")
    return hashlib.sha256(ppm).hexdigest()


def run(cmd):
    out = subprocess.run(
        cmd, timeout=60, stdout=subprocess.PIPE, stderr=subprocess.STDOUT
    )
    if out.returncode:
        raise RuntimeError(out.stdout[:256].decode("utf8", "replace"))
    return out.stdout.decode("utf8", "replace")


def main():
    if not __debug__:
        raise RuntimeError("Python assertions are required")
    arg = argparse.ArgumentParser(description=__doc__)
    arg.add_argument(
        "--box", type=Path, help="Verified Apache PDFBox app 3.0.8 jar. Needs Java."
    )
    arg.add_argument(
        "--pdf-lib",
        type=Path,
        help="Trusted local node_modules/pdf-lib 1.17.1. Needs Node.js.",
    )
    arg.add_argument("--gs", action="store_true", help="Enable Ghostscript pdfwrite")
    arg.add_argument(
        "--pdfkit", action="store_true", help="Enable PDFKit (macOS, swiftc)"
    )
    arg.add_argument(
        "--examples", type=Path, help="Keep each joined PDF under a new folder"
    )
    arg.add_argument(
        "--verify",
        action="store_true",
        help="Verify text, page and structure observations against merge.json",
    )
    a = arg.parse_args()
    reference = json.loads((HERE / "merge.json").read_bytes()) if a.verify else None
    sources = {
        name: DATA / (name + ".pdf")
        for name in sorted({s for pair in cases for s in pair})
    }
    inputs = {k: scan(v) for k, v in sources.items()}
    assert all(x[0] == 1 for x in inputs.values())
    assert inputs["bridge"] == [1, False, []]
    assert all(
        x[1] and len(x[2]) == 1 and x[2][0][0] == "/Figure"
        for name, x in inputs.items()
        if name != "bridge"
    )
    pictures = {k: render(p, 1) for k, p in sources.items()}
    texts = {v[2][0][1]: k for k, v in inputs.items() if v[2] and k != "alt"}
    assert len(texts) == 5
    doc = {
        "inputs": {
            k: hashlib.sha256(p.read_bytes()).hexdigest() for k, p in sources.items()
        },
        "alternatives": {v: k for k, v in texts.items()},
        "cases": cases,
        "runs": {},
    }
    if reference:
        assert all(doc[k] == reference[k] for k in ("inputs", "alternatives", "cases"))
    with tempfile.TemporaryDirectory() as folder:
        temp = Path(folder).resolve()
        keep = a.examples if a.examples else temp
        if a.examples:
            keep.mkdir(exist_ok=False)
        engines = {
            "pypdf": pypdf.__version__,
            "pdfunite": run(["pdfunite", "-v"]).splitlines()[0],
        }
        if a.gs:
            engines["pdfwrite"] = run(["gs", "--version"]).strip()
        if a.box:
            assert hashlib.sha512(a.box.read_bytes()).hexdigest() == BOX
            engines["PDFBox"] = "3.0.8"
        if a.pdf_lib:
            engines["pdf-lib"] = "1.17.1"
        if a.pdfkit:
            run(["swiftc", HERE / "merge.swift", "-o", temp / "mix"])
            engines["PDFKit"] = (
                "macOS " + run(["sw_vers", "-productVersion"]).split(".")[0]
            )
        for engine, version in engines.items():
            rows = []
            for n, blend in enumerate(cases):
                parts = [sources[k] for k in blend]
                target = keep / f"{engine}-{n + 1}.pdf"
                log = ""
                if engine == "pypdf":
                    writer = pypdf.PdfWriter()
                    for p in parts:
                        writer.append(str(p))
                    writer.write(str(target))
                    writer.close()
                elif engine == "pdfunite":
                    log = run(["pdfunite", *parts, target])
                elif engine == "PDFBox":
                    argv = [item for p in parts for item in ["-i", p]]
                    log = run(
                        [
                            "java",
                            f"-Duser.home={temp}",
                            "-Djava.awt.headless=true",
                            "-Duser.language=en",
                            "-jar",
                            a.box,
                            "merge",
                            *argv,
                            "-o",
                            target,
                        ]
                    )
                elif engine == "pdf-lib":
                    log = run(["node", HERE / "combine.cjs", a.pdf_lib, target, *parts])
                elif engine == "PDFKit":
                    log = run([temp / "mix", target, *parts])
                elif engine == "pdfwrite":
                    log = run(
                        [
                            "gs",
                            "-sDEVICE=pdfwrite",
                            "-dNOPAUSE",
                            "-dBATCH",
                            "-dSAFER",
                            "-q",
                            "-sOutputFile=" + str(target),
                            *parts,
                        ]
                    )
                else:
                    raise ValueError(engine)
                pages, tree, alts = scan(target)
                assert pages == len(parts)
                assert all(role == "/Figure" for role, _ in alts)
                kept = [texts[value] for _, value in alts]
                seek = [texts[alt] for src in blend for _, alt in inputs[src][2]]
                same = [
                    render(target, i + 1) == pictures[k] for i, k in enumerate(blend)
                ]
                row = dict(
                    pages=pages,
                    hasTree=tree,
                    figureTexts=kept,
                    sameMultiset=Counter(seek) == Counter(kept),
                    samePixels=same,
                    duplicateIDWarnings=log.count(
                        "already exists in destination IDTree"
                    ),
                )
                if reference:
                    old = reference["runs"][engine]["rows"][n]
                    for k in ("pages", "hasTree", "figureTexts", "sameMultiset"):
                        assert row[k] == old[k], (engine, n, k)
                rows.append(row)
            doc["runs"][engine] = dict(version=version, rows=rows)
        print(json.dumps(doc, indent=2))


if __name__ == "__main__":
    main()
