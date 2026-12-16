# SPDX-License-Identifier: Apache-2.0
"""Compare the missing-only file with a full second copy using fresh profiles."""

from pathlib import Path
import argparse
import sys
import json
import subprocess

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from native import addresses, cycle, read, full  # noqa: E402
from fixtures import html, suite  # noqa: E402


def go(firefox, folder):
    subprocess.run(["node", str(HERE / "compare.cjs"), str(folder)], check=True)
    table = json.loads((folder / "counts.json").read_bytes())
    baseline = json.loads((folder / "first.json").read_bytes())
    result = []
    for row, record, (case, a, b) in zip(table, baseline, suite(), strict=True):
        assert row["case"] == case == record["case"]
        source = addresses(a)
        dest = addresses(b)
        gap = source - dest
        excess = dest - source
        missing = (
            read((folder / (case + "-fill.html")).read_text(encoding="utf8"))
            if gap
            else []
        )
        assert addresses(missing) == gap
        assert not (full(missing) - full(a))
        if gap:
            _, targeted = cycle(firefox, html(b + missing))
            _, blind = cycle(firefox, html(b + a))
            assert addresses(targeted) == source + excess
            assert addresses(blind) == source + dest
            assert not source - addresses(targeted)
            assert not source - addresses(blind)
            after = sum((addresses(targeted) - source).values())
            extra = sum((addresses(blind) - source).values())
        else:
            after = extra = None
        result.append(
            {
                **row,
                "native_spelling_changes": record["rewritten"],
                "beyond_source_after_fill": after,
                "beyond_source_after_full": extra,
            }
        )
        print(case, len(missing), after, extra, flush=True)
    assert len(result) == 8
    (folder / "results.json").write_text(
        json.dumps(result, indent=2) + "\n", encoding="utf8"
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("firefox", type=Path)
    cli.add_argument("output", type=Path)
    a = cli.parse_args()
    go(a.firefox.resolve(strict=True), a.output.resolve(strict=True))
