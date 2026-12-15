"""Build tiny deterministic PDFs. Only ASCII sample data, paths and standard fonts."""

from pathlib import Path
from math import sin, cos, pi
from hashlib import sha256

HERE = Path(__file__).resolve().parent
DEMO = HERE.parent / "demo"
NOTES = {
    "fern.txt": b"Sample packing note for FERN.\nInclude two plant labels.\n",
    "poppy.txt": b"Sample packing note for POPPY.\nInclude a seed envelope.\n",
    "both.txt": b"Synthetic batch totals.\n2 demonstration parcels.\n",
    "alias.txt": b"Sample packing note for FERN.\nInclude two plant labels.\n",
    "edited.txt": b"Sample packing note for FERN.\nInclude three plant labels.\n",
    "blank.txt": b"",
}
CASES = ("catalog", "page", "mixed", "dual", "none")


def stream(content, extra=""):
    return (
        f"<< {extra} /Length {len(content)} >>\nstream\n".encode()
        + content
        + b"\nendstream"
    )


def circle(x, y, r):
    h = r * 0.55228475
    return (
        f"{x + r:.3f} {y:.3f} m "
        + " ".join(
            " ".join(f"{t:.3f}" for t in row) + " c"
            for row in [
                (x + r, y + h, x + h, y + r, x, y + r),
                (x - h, y + r, x - r, y + h, x - r, y),
                (x - r, y - h, x - h, y - r, x, y - r),
                (x + h, y - r, x + r, y - h, x + r, y),
            ]
        )
        + " f"
    )


def design(i):
    colors = [".035 .37 .32", ".81 .25 .135"]
    color = colors[i]
    ink = ".076 .21 .21"
    name = ["FERN", "POPPY"][i]
    ops = []

    def fill(v):
        ops.append(v + " rg")

    def text(x, y, size, t, font="A"):
        ops.append(f"BT /{font} {size} Tf {x} {y} Td ({t}) Tj ET")

    fill(".986 .979 .938")
    ops.append("0 0 420 340 re f")
    fill(color)
    ops.append("0 320 420 20 re f")
    text(28, 280, 11, "PAPER GARDEN     /     SAMPLE PACKING SLIP", "B")
    text(344, 280, 11, "0" + str(i + 1) + "   /   02", "B")
    fill(ink)
    text(26, 204, 42, name, "B")
    text(29, 179, 12, "Demo parcel 0" + str(i + 1))
    fill(color)
    text(29, 118, 10, "MATCHING NOTE", "B")
    fill(ink)
    text(29, 93, 17, name.lower() + ".txt", "B")
    if i == 0:
        ops.append("q .035 .37 .32 RG 3 w 271 78 m 283 139 319 196 359 241 c S Q")
        for j in range(8):
            y = 101 + 16 * j
            x = 276 + 5.9 * j + 0.53 * j * j
            length = 45 - j * 2
            fill(".12 .55 .41")
            ops.append(
                f"{x:.2f} {y} m {x - 3:.2f} {y + 21} {x - length:.2f} {y + 19} {x - length:.2f} {y + 38} c {x - length:.2f} {y + 18} {x - 16:.2f} {y - 1} {x:.2f} {y} c f"
            )
            fill(color)
            ops.append(
                f"{x:.2f} {y} m {x + 27:.2f} {y - 9} {x + length:.2f} {y + 9} {x + length + 11:.2f} {y + 10} c {x + length - 1:.2f} {y + 26} {x + 8:.2f} {y + 4} {x:.2f} {y} c f"
            )
    else:
        ops.append("q .05 .34 .26 RG 3 w 291 79 m 332 131 290 144 314 197 c S Q")
        fill(".1 .44 .31")
        ops.append("301 98 m 333 102 347 95 365 135 c 324 140 303 106 301 98 c f")
        for n in range(5):
            angle = pi * 0.5 + 2 * pi * n / 5
            fill(color if n % 2 else ".96 .35 .185")
            ops.append(circle(313 + 31 * cos(angle), 188 + 31 * sin(angle), 34))
        fill(".98 .72 .22")
        ops.append(circle(313, 188, 24))
        fill(ink)
        ops.append(circle(313, 188, 14))
    fill(".76 .78 .72")
    ops.append("28 65 364 1 re f")
    fill(ink)
    text(
        29,
        34,
        10,
        "Test document    /    Fictional order    /    No personal information",
    )
    return ("\n".join(ops) + "\n").encode("ascii")


def create(case="catalog"):
    if case not in CASES + ("renamed", "edited", "first", "empty", "associated"):
        raise ValueError(case)
    items = [
        None,
        None,
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    ]

    def add(b):
        items.append(b.encode("ascii") if isinstance(b, str) else b)
        return f"{len(items)} 0 R"

    def spec(name, content=None):
        k = add(
            stream(NOTES[content or name], "/Type /EmbeddedFile /Subtype /text#2Fplain")
        )
        return add(
            f"<< /Type /Filespec /F ({name}) /UF ({name}) /AFRelationship /Data /EF << /F {k} /UF {k} >> >>"
        )

    catalog = {}
    pins = [None, None]
    names = ["fern.txt", "poppy.txt"]
    if case in ("catalog", "dual"):
        catalog = {n: spec(n) for n in names}
    if case == "first":
        catalog = {"fern.txt": spec("fern.txt")}
    if case == "renamed":
        catalog = {"alias.txt": spec("alias.txt")}
    if case == "edited":
        catalog = {"fern.txt": spec("fern.txt", "edited.txt")}
    if case == "empty":
        catalog = {"blank.txt": spec("blank.txt")}
    if case == "mixed":
        catalog = {"both.txt": spec("both.txt")}
    if case == "dual":
        pins = [catalog[n] for n in names]
    if case in ("page", "mixed"):
        pins = [spec(n) for n in names]
    root = "<< /Type /Catalog /Pages 2 0 R"
    if catalog:
        entries = " ".join(f"({n}) {k}" for n, k in sorted(catalog.items()))
        root += f" /Names << /EmbeddedFiles << /Names [{entries}] >> >>"
    if case == "associated":
        root += " /AF [" + spec("fern.txt") + "]"
    items[0] = (root + " >>").encode()
    kids = []
    for i, ref in enumerate(pins):
        body = add(stream(design(i)))
        annots = ""
        if ref:
            link = add(
                f"<< /Type /Annot /Subtype /FileAttachment /FS {ref} /Rect [182 90 197 105] /Name /Paperclip /Contents (Sample packing note) /F 4 >>"
            )
            annots = " /Annots [" + link + "]"
        page = add(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 340] /Resources << /Font << /A 3 0 R /B 4 0 R >> >> /Contents {body}{annots} >>"
        )
        kids.append(page)
    items[1] = ("<< /Type /Pages /Count 2 /Kids [" + " ".join(kids) + "] >>").encode()
    data = bytearray(b"%PDF-1.7\n%\xaa\xbe\xfb\xc5\n")
    starts = []
    for n, it in enumerate(items, 1):
        starts.append(len(data))
        data.extend(f"{n} 0 obj\n".encode() + it + b"\nendobj\n")
    start = len(data)
    data.extend(f"xref\n0 {len(items) + 1}\n0000000000 65535 f \n".encode())
    for offset in starts:
        data.extend(f"{offset:010d} 00000 n \n".encode())
    data.extend(
        f"trailer\n<< /Size {len(items) + 1} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n".encode()
    )
    return bytes(data)


if __name__ == "__main__":
    DEMO.mkdir(exist_ok=True)
    for case in CASES + ("renamed", "edited", "first", "empty", "associated"):
        data = create(case)
        (DEMO / f"{case}.pdf").write_bytes(data)
        print(case, len(data), sha256(data).hexdigest()[:12])
