"""Check the distributed reports and all generated manuscript variants.
Requires Python 3.10+, pypdf and current Node.js. No TeX engine needed.
"""

import hashlib
import json
from pathlib import Path
import subprocess
import sys

if not __debug__:
    raise ValueError("Enable Python assertions")
root = Path(__file__).resolve().parents[1]
study = root / "study"
sys.path.insert(0, str(study))


def read(stem):
    return json.loads((study / (stem + ".json")).read_bytes())


def sha(buf):
    return hashlib.sha256(buf).hexdigest()


def cli(expected, *args):
    r = subprocess.run(
        [sys.executable, "-I", str(root / "check.py"), *args],
        cwd=root / "demo",
        capture_output=True,
    )
    assert r.returncode == expected, (r.returncode, r.stdout, r.stderr)
    d = json.loads(r.stdout)
    assert not r.stderr and not any(arg.encode() in r.stdout for arg in args)
    return d


def main():
    from compile_cases import source
    from tags import content, scan
    from cards import page

    article = read("results")
    variants = read("tags")["results"]
    examples = []
    assert len(article["runs"]) == 4 and len(article["cases"]) == 54
    for row in article["cases"]:
        kind, case = row["element"], row["variant"]
        text = source(kind, case)
        assert sha(text.encode("ascii")) == row["input"]
        warn = case == "omitted" and not kind.startswith("table")
        assert row["itemWarning"] == row["documentWarning"] == int(warn)
        expected = {
            "omitted": ["noLong"],
            "empty": ["blank"],
            "spaces": ["blank"],
            "comment": ["blank"],
            "short-only": ["shortOnly"],
            "todo": ["placeholder"],
            "caption": ["caption"],
        }.get(case, [])
        examples.append([text, kind, expected])
    for trial in variants:
        for row in trial["rows"]:
            key = row["case"]
            text = content(key, trial["tagging"])
            assert sha(text.encode("ascii")) == row["source"]
            expected = {
                "none": ["noLong"],
                "empty": ["blank"],
                "alt": ["noLong"],
                "clash": ["conflict"],
            }.get(key, [])
            examples.append([text, "figure", expected])
            if (
                trial["tagging"]
                and trial["engine"] == "lualatex"
                and (root / "demo" / (key + ".tex")).exists()
            ):
                pages, tree, values = scan(root / "demo" / (key + ".pdf"))
                assert (
                    pages == 1 and tree and values == [["/Figure", row["figureAlt"][0]]]
                )
    assert len(examples) == 82
    script = r"""
      import {readFileSync} from "node:fs"
      import assert from "node:assert/strict"
      import {manuscript} from "./src/tex.mjs"
      let cases=JSON.parse(readFileSync(0,"utf8"))
      for(const [text,kind,notes] of cases){
        const scan=manuscript([{path:"mini.tex",text}])
        assert.deepEqual(scan.warnings,[])
        assert.equal(scan.rows.length,1)
        const [r]=scan.rows
        assert.equal(r.kind,kind==="appendix"?"figure":kind)
        assert.equal(r.appendix,kind==="appendix")
        assert.deepEqual(r.notes,notes)
      }
    """
    subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=root,
        input=json.dumps(examples).encode(),
        check=True,
    )
    ref = read("merge")
    for k, h in ref["inputs"].items():
        assert sha((root / "demo" / (k + ".pdf")).read_bytes()) == h
    for k in ["arch", "steps"]:
        assert page(k) == (root / "demo" / (k + ".pdf")).read_bytes()
    assert cli(1, "partial.pdf")["after"]["repeated_page_keys"] == 1
    assert cli(0, "kept.pdf")["same"] == 2
    assert cli(1, "flat.pdf")["removed"] == 2
    assert cli(0, "kept.pdf", "--before", "steps.pdf", "arch.pdf")["same"] == 2
    assert cli(1, "kept.pdf", "--before", "steps.pdf", "steps.pdf")["removed"] == 1
    assert (
        cli(2, "kept.pdf", "--before", "bridge.pdf")["status"] == "incomplete-baseline"
    )
    assert cli(2, "missing.pdf")["status"] == "unreadable"
    print(
        "Checked 54 warning fixtures, 28 tagging runs, both merge cards and 7 CLI cases."
    )


if __name__ == "__main__":
    main()
