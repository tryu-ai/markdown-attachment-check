"""Package just the original four-folder example. Python 3, standard library."""

from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED

base = Path(__file__).resolve().parents[1]
cases = ["before", "swap", "move", "missing"]
absolute = {
    "before": ["coast/cover.svg", "valley/cover.svg"],
    "move": ["pictures/harbor.svg", "pictures/valley.svg"],
    "swap": ["coast/cover.svg", "valley/cover.svg"],
    "missing": ["pictures/harbor.svg", "valley/cover.svg"],
}
with ZipFile(base / "example.zip", "w", ZIP_STORED) as target:
    for group in cases:
        for name in ["01-lighthouse.md", "02-bridge.md", *absolute[group]]:
            rel = f"{group}/{name}"
            data = (base / "example" / rel).read_bytes()
            item = ZipInfo(rel, (2026, 12, 15, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            target.writestr(item, data)
with ZipFile(base / "example.zip") as target:
    assert target.testzip() is None and len(target.infolist()) == 16
    for name in target.namelist():
        assert target.read(name) == (base / "example" / name).read_bytes()
