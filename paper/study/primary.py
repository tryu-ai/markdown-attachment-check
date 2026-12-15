"""Primary-input extension. Requires qpdf 12.4.3, pypdf and pdftoppm.
Compare first-input and empty-input joins of two visibly different cards.
"""

import json
from pathlib import Path
from tempfile import TemporaryDirectory

from merge import DATA, render, run
from tags import scan
from pypdf import PdfReader


def test(out, first, second, primary):
    names = [DATA / (stem + ".pdf") for stem in (first, second)]
    cmd = [
        "qpdf",
        "--deterministic-id",
        names[0] if primary else "--empty",
        "--pages",
        "." if primary else names[0],
        names[1],
        "--",
        out,
    ]
    run(cmd)
    run(["qpdf", "--check", out])
    visible = [render(out, i + 1) == render(path, 1) for i, path in enumerate(names)]
    pages, tree, values = scan(out)
    keys = [p.get("/StructParents") for p in PdfReader(out).pages]
    expected = scan(names[0])[2] if primary else []
    assert pages == 2 and all(visible)
    assert tree == primary and values == expected
    if primary:
        assert keys == [0, 0]
    if primary and first == "arch":
        assert out.read_bytes() == (DATA / "partial.pdf").read_bytes()
    return {
        "parts": [first, second],
        "primary": first if primary else None,
        "samePixels": visible,
        "pageKeys": keys,
        "structure": tree,
        "rootFigures": values,
    }


if __name__ == "__main__":
    if not __debug__:
        raise ValueError("Enable assertions")
    assert run(["qpdf", "--version"]).splitlines()[0] == "qpdf version 12.4.3"
    with TemporaryDirectory() as folder:
        result = [
            test(Path(folder) / (str(i) + "-" + str(primary) + ".pdf"), a, b, primary)
            for i, (a, b) in enumerate([("arch", "steps"), ("steps", "arch")])
            for primary in (True, False)
        ]
    print(json.dumps(result, indent=2))
