"""Count figure descriptions before and after merging locally generated PDFs.

python -m pip install pypdf==7.3.1
python check.py merged-cards.pdf
python check.py final.pdf --before chapter1.pdf chapter2.pdf

Exit 0 means the observed nonempty Figure text counts and page count agree,
with a nonempty comparison, no empty Figure nodes or repeated page keys. Exit 1 means a
change or blank Figure. Exit 2 means no baseline evidence, unreadable files
or unsupported input. No files, paths or descriptions appear in the JSON.
"""

from argparse import ArgumentParser
from collections import Counter
from contextlib import redirect_stderr
import json
from pathlib import Path
import os
import unicodedata

from pypdf import PdfReader
from pypdf.generic import ArrayObject, DictionaryObject, TextStringObject


def count(paths):
    texts = Counter()
    pages = trees = blanks = repeated_keys = 0
    for path in paths:
        if not path.is_file() or path.stat().st_size > 96 * 1024**2:
            raise ValueError("size")
        with path.open("rb") as f:
            reader = PdfReader(f)
            pages += len(reader.pages)
            root = reader.root_object.get("/StructTreeRoot")
            if root is None:
                continue
            top = root.get_object()
            if not isinstance(top, DictionaryObject):
                continue
            trees += 1
            keys = [page.get("/StructParents") for page in reader.pages]
            keys = [k for k in keys if isinstance(k, int)]
            repeated_keys += len(keys) - len(set(keys))
            stack = [top]
            seen = set()
            while stack:
                obj = stack.pop()
                if hasattr(obj, "get_object"):
                    obj = obj.get_object()
                if not isinstance(obj, (ArrayObject, DictionaryObject)):
                    continue
                if id(obj) in seen:
                    continue
                seen.add(id(obj))
                if len(seen) > 250000:
                    raise ValueError("size")
                if isinstance(obj, ArrayObject):
                    stack.extend(obj)
                    continue
                if obj.get("/S") == "/Figure":
                    key = obj.get("/Alt")
                    value = key.get_object() if key is not None else None
                    if not isinstance(value, TextStringObject):
                        key = obj.get("/ActualText")
                        value = key.get_object() if key is not None else None
                    s = (
                        " ".join(unicodedata.normalize("NFC", value).split())
                        if isinstance(value, TextStringObject)
                        else ""
                    )
                    if s:
                        texts[s] += 1
                    else:
                        blanks += 1
                stack.append(obj.get("/K"))
    return texts, dict(
        files=len(paths),
        pages=pages,
        trees=trees,
        nonempty=texts.total(),
        blank=blanks,
        repeated_page_keys=repeated_keys,
    )


def compare(final, before):
    original, old = count(before)
    current, new = count([final])
    checks = dict(
        before=old,
        after=new,
        same=(original & current).total(),
        added=(current - original).total(),
        removed=(original - current).total(),
    )
    if old["trees"] < old["files"] or not original:
        return 2, dict(checks, status="incomplete-baseline")
    if (
        current != original
        or new["repeated_page_keys"]
        or old["repeated_page_keys"]
        or new["blank"]
        or old["blank"]
        or new["pages"] != old["pages"]
    ):
        return 1, dict(checks, status="review")
    return 0, dict(checks, status="counts-agree")


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("final", type=Path, help="Merged PDF")
    parser.add_argument(
        "--before",
        type=Path,
        nargs="+",
        help="Original PDFs. Defaults to the two demo cards.",
    )
    args = parser.parse_args()
    base = Path(__file__).resolve().parent / "demo"
    originals = args.before or [base / "arch.pdf", base / "steps.pdf"]
    try:
        with open(os.devnull, "w") as hush, redirect_stderr(hush):
            code, report = compare(args.final, originals)
    except Exception:
        code, report = 2, {"status": "unreadable"}
    print(json.dumps(report, sort_keys=True))
    return code


if __name__ == "__main__":
    raise SystemExit(main())
