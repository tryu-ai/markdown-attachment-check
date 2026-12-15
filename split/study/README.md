# Two slips, ten ways to split them

[Try the three examples](https://tryu-ai.github.io/markdown-attachment-check/split/) · [中文](README.zh.md) · [Per-output data](results.json) · [Initial cases](plan.md)

A [request in the PDF.js tracker](https://github.com/mozilla/pdf.js/issues/22774) asked for an option to omit document attachments when extracting pages. We reproduced the behavior with two different notes. Then we varied how files were attached and how the pages were extracted.

**Start with the same [two-page file](../demo/catalog.pdf).** The outgoing documents contain a single page each. With qpdf 12.4.3, these commands select the same visible page and differ in the number of document attachments they carry over.

```sh
qpdf ../demo/catalog.pdf --pages . 1 -- from-original.pdf
qpdf --empty --pages ../demo/catalog.pdf 1 -- from-empty.pdf
pdfdetach -list from-original.pdf
pdfdetach -list from-empty.pdf
```

The first file lists two. The second lists zero. The [qpdf manual](https://qpdf.readthedocs.io/en/stable/cli.html#page-selection) explains the effect of choosing a primary document. To send exactly one note, you also need to decide which one goes to whom. For example, try the second command on [page.pdf](../demo/page.pdf), whose notes are page attachment annotations. The first page then carries only `fern.txt`.

## Results

Each number counts distinct attachment byte sequences successfully read from **one** output. The two single-page outputs agree in all 50 cells. The counts exclude unreachable objects. A pin and a name-tree reference to the same content count once here.

| Route | Catalog | Page | Mixed | Dual | None |
| --- | ---: | ---: | ---: | ---: | ---: |
| PDF.js 6.5.438 · extractPages | 2 | 1 | 2 | 2 | 0 |
| Poppler 26.07.0 · pdfseparate | 2 | 1 | 2 | 2 | 0 |
| qpdf 12.4.3 · primary + --pages | 2 | 1 | 2 | 2 | 0 |
| pypdf 7.3.1 · clone + remove_page | 2 | 1 | 2 | 2 | 0 |
| qpdf 12.4.3 · --empty + --pages | 0 | 1 | 1 | 1 | 0 |
| qpdf 12.4.3 · --split-pages=1 | 0 | 1 | 1 | 1 | 0 |
| pypdf 7.3.1 · add_page | 0 | 1 | 1 | 1 | 0 |
| pdf-lib 1.17.1 · copyPages | 0 | 1 | 1 | 1 | 0 |
| PDFBox 3.0.8 · split | 0 | 1 | 1 | 1 | 0 |
| PDFKit on macOS 26.5.1 · insert | 0 | 0* | 0* | 0* | 0 |

- **Catalog** lists the two text attachments at document level. **Page** pins the matching attachment to each page. **Mixed** adds a shared third attachment to the two page pins. **Dual** lists the two notes and also pins each to its own page. **None** has no files.
- **Asterisk.** In six outputs from the [PDFKit program](split.swift) we saw an attachment name with no readable content. pypdf reported a malformed dictionary, Poppler could list a name but failed to save the bytes, and PDF.js returned no content. Those six count as unresolved references. No inference about the Preview app follows.
- All 100 outputs had the intended single slip text. 90 matched the original page body's pixels in Poppler at 72 dpi with annotations hidden. The 10 from the PDFKit program differed. In the catalog-only case, 8 of the 18 matching renders carried both files and 10 carried neither. No rate here estimates the frequency of disclosure in real documents.

pypdf traverses the simple name trees and page annotations in these generated files. `pdfdetach` independently lists and saves attachments by index to a temporary path. We compare sorted SHA-256 values to the known contents. `payloadsMatch` means the **successfully retrieved** payload multisets matched across both readers. Also check `popplerFailures` and `unreadable`. These refer to active objects in two lists. Even when they contain no entries, bytes may remain elsewhere.

## Rerun

In this directory use Python 3.11+, pypdf 7.3.1 and Poppler utilities on PATH. Use a fresh destination for each run. The basic run tests two pypdf routes and pdfseparate.

```sh
python3 check.py --out basic.json
```

Optional routes use qpdf, Node 26, PDFBox with Java, and Swift with PDFKit on macOS. Install the [reader dependencies](../README.md) first. Point `LIB` to a trusted local pdf-lib 1.17.1 folder, and `BOX` to the [Apache PDFBox 3.0.8 application JAR](https://pdfbox.apache.org/download.html). The script checks the JAR's SHA-512. Omit switches for unavailable tools.

```sh
python3 check.py --out again.json --keep regenerated --qpdf --pdfkit \
  --box "$BOX" --lib "$LIB" --pdfjs ../../paper/build/node_modules/pdfjs-dist
SPLIT_COMPARE="$PWD/regenerated" node --test ../tests/reader.test.mjs
```

The optional last test requires all ten routes. It reopens all 100 outputs using PDF.js, checks document references, page pins and unreadable content against the published results and checks successfully read hashes against the source notes. The published comparison was run twice. Both result JSON files were byte identical. Generated PDFs can have different creation dates and IDs. [Checksums](outputs.sha256) describe the particular downloads on this page. Run their checksum check from the parent folder.

The [sample generator](samples.py) is original. The downloadable pairs come from PDF.js on `catalog`, qpdf with an empty primary on `catalog`, and the same qpdf operation on `page`. The two page previews use Poppler with annotations hidden. The study deliberately keeps names and file contents simple. It does not test ZIP payloads, arbitrary PDFs, document sanitation, encryption behavior, signatures or nested files.
