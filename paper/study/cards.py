"""Two small, distinct tagged pages drawn from scratch. Run --verify to compare."""

from argparse import ArgumentParser
from pathlib import Path

ART = {
    "arch": (
        "01",
        "The arch",
        "A bridge with one round arch crosses three lines of water.",
    ),
    "steps": (
        "02",
        "The steps",
        "Four steps rise to the right. An orange ball rests on the top step.",
    ),
}
INK = "0.07 0.22 0.20 rg"
TEAL = "0.04 0.36 0.31 rg"
PAPER = "0.98 0.97 0.94 rg"
ORANGE = "0.85 0.29 0.12 rg"


def page(kind):
    number, title, alt = ART[kind]
    if kind == "arch":
        art = f"""{TEAL}
125 113 m 125 192 l 387 192 l 387 113 l 315 113 l
315 145.58 288.58 172 256 172 c
223.42 172 197 145.58 197 113 c h f
{ORANGE}
114 192 284 7 re f
0.04 0.36 0.31 RG 4 w 1 J
110 102 m 402 102 l 141 91 m 371 91 l 173 80 m 339 80 l S"""
    else:
        art = f"""{TEAL}
134 80 m 134 105 l 195 105 l 195 130 l 256 130 l
256 155 l 317 155 l 317 180 l 378 180 l 378 80 l h f
{ORANGE}
363 195 m 363 203.284 356.284 210 348 210 c
339.716 210 333 203.284 333 195 c
333 186.716 339.716 180 348 180 c
356.284 180 363 186.716 363 195 c f"""
    content = f"""/Artifact BMC
{PAPER}
0 0 512 320 re f
0.79 0.83 0.79 RG 0.8 w 32 248 m 480 248 l S
EMC
/H1 <</MCID 0>> BDC
{INK}
BT /H 21 Tf 32 269 Td ({title}) Tj ET
{TEAL}
BT /H 11 Tf 404 271 Td (CARD  {number} / 02) Tj ET
EMC
/Figure <</MCID 1>> BDC
{art}
EMC
/P <</MCID 2>> BDC
{INK}
BT /R 11 Tf 32 32 Td (Merge both cards, then look for two figure descriptions in the resulting PDF.) Tj ET
EMC
"""
    doc = [
        "<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /MarkInfo << /Marked true >> /StructTreeRoot 7 0 R /ViewerPreferences << /DisplayDocTitle true >> >>",
        "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 512 320] /StructParents 0 /Tabs /S /Resources << /Font << /H 5 0 R /R 6 0 R >> >> /Contents 4 0 R >>",
        f"<< /Length {len(content)} >>\nstream\n{content}endstream",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        "<< /Type /StructTreeRoot /K [8 0 R] /ParentTree 12 0 R /ParentTreeNextKey 1 >>",
        "<< /Type /StructElem /S /Document /P 7 0 R /K [9 0 R 10 0 R 11 0 R] >>",
        "<< /Type /StructElem /S /H1 /P 8 0 R /Pg 3 0 R /K 0 >>",
        f"<< /Type /StructElem /S /Figure /P 8 0 R /Pg 3 0 R /K 1 /Alt ({alt}) >>",
        "<< /Type /StructElem /S /P /P 8 0 R /Pg 3 0 R /K 2 >>",
        "<< /Nums [0 [9 0 R 10 0 R 11 0 R]] >>",
        f"<< /Title ({title} - figure text test {number}) >>",
    ]
    data = "%PDF-1.7\n% cards\n"
    offsets = ["0000000000 65535 f \n"]
    for i, obj in enumerate(doc, 1):
        offsets.append(f"{len(data):010d} 00000 n \n")
        data += f"{i} 0 obj\n{obj}\nendobj\n"
    xref = len(data)
    data += f"xref\n0 {len(offsets)}\n" + "".join(offsets)
    data += f"trailer\n<< /Size {len(offsets)} /Root 1 0 R /Info 13 0 R >>\nstartxref\n{xref}\n%%EOF\n"
    return data.encode("ascii")


if __name__ == "__main__":
    arg = ArgumentParser(description=__doc__)
    arg.add_argument("--verify", action="store_true")
    opt = arg.parse_args()
    for name in ART:
        target = Path(__file__).resolve().parents[1] / "demo" / (name + ".pdf")
        if opt.verify:
            if page(name) != target.read_bytes():
                raise ValueError("Mismatch in " + target.name)
        else:
            target.write_bytes(page(name))
