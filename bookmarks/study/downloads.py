# SPDX-License-Identifier: Apache-2.0
"""Import only the two known, generated cases downloaded by tests/browser.py."""

from pathlib import Path
import argparse
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from native import cycle, full  # noqa: E402
from fixtures import series, html  # noqa: E402


def check(firefox, folder):
    sample, _ = series()
    done = 0
    for engine in ("chromium", "firefox", "webkit"):
        for lang in ("en", "zh"):
            for kind, expected in (("add", [sample[2], sample[3]]), ("all", sample)):
                src = (folder / f"{engine}-{lang}-{kind}.html").read_text(
                    encoding="utf-8"
                )
                if src != html(expected):
                    raise ValueError("Unexpected sample. Run the browser tests first.")
                _, found = cycle(firefox, src)
                assert full(found) == full(expected)
                done += 1
    print(done, "sample downloads verified through fresh Firefox imports", flush=True)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("firefox", type=Path)
    cli.add_argument("folder", type=Path)
    args = cli.parse_args()
    check(args.firefox.resolve(strict=True), args.folder.resolve(strict=True))
