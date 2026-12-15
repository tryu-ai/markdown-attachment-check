"""Compare independent page extraction recipes on five synthetic inputs.

No user files are read. Python 3.11+, pypdf and Poppler required.
Optional routes depend on trusted local packages supplied by the caller.
"""

from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256, sha512
import argparse
import json
import subprocess
import sys
import pypdf
from samples import create, CASES, NOTES, DEMO, HERE

BOX = (
    "768847238f683568507bf73570a2b6fedcbe58b25c7b4f97fba536ba110b290f"
    "e96ba065aed58629d41fb94857d76bc1978c2f31d294b553c69f287f71ee9600"
)


def digest(b):
    return sha256(b).hexdigest()


def run(*args):
    try:
        return subprocess.run(
            args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, timeout=90
        ).stdout
    except subprocess.CalledProcessError as exc:
        print(exc.stderr.decode(errors="replace")[-380:], file=sys.stderr)
        raise


def body(file, n):
    pix = run(
        "pdftoppm",
        "-hide-annotations",
        "-r",
        "72",
        "-f",
        str(n),
        "-l",
        str(n),
        "-singlefile",
        file,
    )
    if not pix.startswith(b"P6") or len(pix) < 100000:
        raise ValueError("raster")
    return digest(pix)


def inspect(out, case, n, ref):
    pdf = pypdf.PdfReader(out)
    if len(pdf.pages) != 1:
        raise ValueError("expected single page")
    p = pdf.pages[0]
    text = p.extract_text()
    names = pdf.trailer["/Root"].get("/Names", {})
    emb = names.get_object().get("/EmbeddedFiles", {}) if names else {}
    tree = emb.get_object().get("/Names", []) if emb else []
    if emb and emb.get_object().get("/Kids"):
        raise ValueError("unexpected multilevel tree")

    unreadable = []

    def read_spec(spec):
        f = spec.get_object()
        name = f.get("/UF") or f.get("/F")
        stream = f["/EF"]
        link = stream.get("/UF") or stream.get("/F")
        if link is None or not hasattr(link.get_object(), "get_data"):
            unreadable.append(name)
            return name
        data = link.get_object().get_data()
        if name not in NOTES or data != NOTES[name]:
            raise ValueError("unexpected attachment")
        return name

    catalog = sorted(read_spec(t) for t in tree[1::2])
    pinned = sorted(
        read_spec(a.get_object()["/FS"])
        for a in p.get("/Annots", [])
        if a.get_object().get("/Subtype") == "/FileAttachment"
    )
    if sorted(pdf.attachments.keys()) != catalog:
        raise ValueError("unexpected pypdf name tree")
    detached = run("pdfdetach", "-list", out).decode().splitlines()
    size = int(detached[0].split(" ")[0])
    check = []
    detach_failed = 0
    with TemporaryDirectory() as temp:
        f = Path(temp) / "item"
        for j in range(1, size + 1):
            task = subprocess.run(
                ["pdfdetach", "-save", str(j), "-o", f, out],
                capture_output=True,
                timeout=20,
            )
            if task.returncode:
                detach_failed += 1
            else:
                check.append(digest(f.read_bytes()))
            f.unlink(missing_ok=True)
    recovered = list(catalog + pinned)
    for missing in unreadable:
        recovered.remove(missing)
    expected = sorted(digest(NOTES[name]) for name in recovered)
    own, other = ["fern.txt", "poppy.txt"] if n == 1 else ["poppy.txt", "fern.txt"]
    all_entries = set(recovered)
    return dict(
        case=case,
        page=n,
        document=catalog,
        pins=pinned,
        distinct=len(set(expected)),
        own=own in all_entries,
        other=other in all_entries,
        bodyMatch=body(out, 1) == ref,
        textMatch=own in text and other not in text,
        unreadable=sorted(unreadable),
        popplerCount=size,
        popplerFailures=detach_failed,
        payloadsMatch=expected == sorted(check),
    )


def split(key, source, folder, args):
    output = [folder / f"{j}.pdf" for j in (1, 2)]
    if key in ("pypdfAdd", "pypdfRemove"):
        for i, path in enumerate(output):
            if key == "pypdfAdd":
                doc = pypdf.PdfReader(source)
                out = pypdf.PdfWriter()
                out.add_page(doc.pages[i])
            else:
                out = pypdf.PdfWriter(clone_from=source)
                out.remove_page(1 - i)
            out.write(path)
    elif key == "pdfseparate":
        run("pdfseparate", source, folder / "%d.pdf")
    elif key == "qpdfSplit":
        run("qpdf", source, "--split-pages=1", folder / "%d.pdf")
    elif key in ("qpdfKeep", "qpdfEmpty"):
        for j, path in enumerate(output, 1):
            base, inside = (source, ".") if key == "qpdfKeep" else ("--empty", source)
            run("qpdf", base, "--pages", inside, str(j), "--", path)
    elif key == "pdfbox":
        run(
            "java",
            f"-Duser.home={folder}",
            "-Djava.awt.headless=true",
            "-Duser.language=en",
            "-jar",
            args.box,
            "split",
            f"-i={source}",
            f"-outputPrefix={folder / 'box'}",
        )
        for j, path in enumerate(output, 1):
            (folder / f"box-{j}.pdf").rename(path)
    elif key in ("pdfjs", "pdfLib"):
        lib = args.pdfjs if key == "pdfjs" else args.lib
        run("node", HERE / "split.mjs", key, source, folder, lib.resolve())
    elif key == "pdfkit":
        run(args.kit, source, folder)
    else:
        raise ValueError(key)
    return output


def main():
    if not __debug__:
        raise ValueError("Keep checks enabled")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdfjs", type=Path, help="Local pdfjs-dist 6.5.438")
    parser.add_argument("--lib", type=Path, help="Local pdf-lib 1.17.1")
    parser.add_argument("--box", type=Path, help="Apache PDFBox app 3.0.8 JAR")
    parser.add_argument("--pdfkit", action="store_true", help="Use PDFKit on macOS")
    parser.add_argument(
        "--qpdf", action="store_true", help="Compare three qpdf commands"
    )
    parser.add_argument(
        "--keep", type=Path, help="New output directory for the single pages"
    )
    parser.add_argument("--out", type=Path, required=True, help="New JSON file")
    args = parser.parse_args()
    for line in (HERE / "inputs.sha256").read_text().splitlines():
        h, file = line.split("  ")
        if digest((HERE / file).read_bytes()) != h:
            raise ValueError(file)
    versions = {
        "pypdf": pypdf.__version__,
        "Poppler": subprocess.run(
            ["pdfdetach", "-v"], capture_output=True, text=True, check=False
        )
        .stderr.splitlines()[0]
        .split()[-1],
    }
    methods = ["pypdfAdd", "pypdfRemove", "pdfseparate"]
    if args.qpdf:
        versions["qpdf"] = run("qpdf", "--version").decode().splitlines()[0].split()[-1]
        methods.extend(["qpdfKeep", "qpdfEmpty", "qpdfSplit"])
    if args.box:
        if sha512(args.box.read_bytes()).hexdigest() != BOX:
            raise ValueError("PDFBox JAR")
        versions["PDFBox"] = "3.0.8"
        methods.append("pdfbox")
    if args.pdfjs or args.lib:
        versions["Node"] = run("node", "--version").decode().strip()
    if args.pdfjs:
        versions["pdfjs-dist"] = "6.5.438"
        methods.append("pdfjs")
    if args.lib:
        versions["pdf-lib"] = "1.17.1"
        methods.append("pdfLib")
    if args.keep:
        args.keep.mkdir(parents=True, exist_ok=False)
    result = dict(
        versions=versions,
        inputs={},
        payloads={n: digest(NOTES[n]) for n in ["fern.txt", "poppy.txt", "both.txt"]},
        runs={},
    )
    sources = {}
    for case in CASES:
        f = DEMO / f"{case}.pdf"
        if f.read_bytes() != create(case):
            raise ValueError("regenerate samples first")
        sources[case] = [body(f, i) for i in (1, 2)]
        result["inputs"][case] = digest(f.read_bytes())
    with TemporaryDirectory() as tmp:
        if args.pdfkit:
            args.kit = Path(tmp) / "kit"
            run("swiftc", HERE / "split.swift", "-o", args.kit)
            methods.append("pdfkit")
            versions["PDFKit macOS"] = (
                run("sw_vers", "-productVersion").decode().strip()
            )
        for method in methods:
            rows = []
            for case in CASES:
                folder = (args.keep or Path(tmp)) / method / case
                folder.mkdir(parents=True, exist_ok=False)
                for j, f in enumerate(
                    split(method, DEMO / f"{case}.pdf", folder, args), 1
                ):
                    rows.append(inspect(f, case, j, sources[case][j - 1]))
            result["runs"][method] = rows
            print(
                method,
                "catalog entries",
                sum(len(r["document"]) for r in rows if r["case"] == "catalog"),
                "body",
                sum(r["bodyMatch"] for r in rows),
                "bytes",
                sum(r["payloadsMatch"] for r in rows),
                flush=True,
            )
    with args.out.open("x", encoding="utf-8") as f:
        json.dump(result, f, indent=2, sort_keys=True)
        f.write("\n")


if __name__ == "__main__":
    main()
