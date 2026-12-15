# What survived the merge?

[Try the two cards](https://tryu-ai.github.io/markdown-attachment-check/paper/#merge) · [中文](README.zh.md) · [Rebuild the page](../README.md#build-and-test)

An arch and a staircase fit in two small PDFs. Put them through your usual workflow. Can you still find the words for both pictures on the right pages?

We made this test after reading [a report about joining several documents and a cover page](https://community.adobe.com/questions-9/retain-alt-text-when-combining-pdf-files-in-acrobat-pro-1298713) and [a report about stale descriptions after export](https://indesign.uservoice.com/forums/601180-adobe-indesign-bugs/suggestions/49640696-alt-text-and-field-descriptions-tooltips-do-not-ex?category_id=419779). Our tests use original pages and the software listed here. We did not test the products discussed in those reports.

## One tagged merge, two readings

[This two-page output](../demo/partial.pdf) looks right in our render. Both pages have `/StructParents 0`. The parent tree has one key. Going down from `/StructTreeRoot` in pypdf 7.3.1 finds **one** Figure, describing the arch. Asking PDF.js 6.5.438 for the structure of each page returns the arch text **twice**. The second Figure entry has no child content on that page.

Reversing the primary and secondary inputs repeats the steps instead. Starting with an empty primary yields no structure tree in either order. Both pages in all four joins render identically to their inputs with Poppler 26.07.0 at 115 dpi. This makes the test useful even with a visually perfect preview.

Try the commands from `paper/demo/` with [qpdf 12.4.3](https://github.com/qpdf/qpdf/releases/tag/v12.4.3).

```sh
qpdf --deterministic-id arch.pdf --pages . steps.pdf -- first.pdf
qpdf --deterministic-id steps.pdf --pages . arch.pdf -- second.pdf
qpdf --deterministic-id --empty --pages arch.pdf steps.pdf -- empty.pdf
python ../check.py first.pdf
```

The last command should return 1. Compare the generated files with the built-in cards in the browser. [primary.py](primary.py) reproduces the four joins and inspects the document root, page keys and images of pages. [primary.json](primary.json) records the output. [The qpdf manual](https://qpdf.readthedocs.io/en/stable/cli.html#page-selection) documents how the primary input supplies document-level information. See also the [ongoing discussion of tagged documents](https://github.com/qpdf/qpdf/issues/490) and [PDF.js structure reader](https://github.com/mozilla/pdf.js/blob/v6.5.438/src/core/struct_tree.js).

This four-join extension is separate from the test below. We do not infer how a particular screen reader handles the file. Compare the page view, the document tree and the actual reading experience.

## Six paths through the same ten inputs

Each cell counts complete joins. “Same pages” requires byte equality of **every** page rendered by `pdftoppm` at 115 dpi against its original. “Same texts” compares the multiset of the original Figure alternatives in the document tree with the merged tree. An accurate copy of a stale description still counts as preserved. A rendering mismatch can be as small as a font rasterization change.

| Operation | Same pages | Structure tree present | Same texts |
| --- | ---: | ---: | ---: |
| Apache PDFBox 3.0.8 `merge` | 10/10 | 10/10 | 10/10 |
| pypdf 7.3.1 `PdfWriter.append` | 10/10 | 0/10 | 0/10 |
| Poppler 26.07.0 `pdfunite` | 10/10 | 0/10 | 0/10 |
| pdf-lib 1.17.1 `copyPages` | 10/10 | 0/10 | 0/10 |
| PDFKit on macOS 26, insert into a new document | 0/10 | 0/10 | 0/10 |
| Ghostscript 10.07.1 `pdfwrite` | 0/10 | 0/10 | 0/10 |

These are a small stress test of specific code paths. We first examined one pair while picking methods, repeated joins in both orders, kept duplicate descriptions, tried an untagged graphic at the front, middle and end, and finally added the distinct arch and steps. The inputs are related. There is no estimate of failure frequency for documents in the wild.

PDFBox reported duplicate element IDs in eight joins, each involving two tagged LaTeX inputs. The two cards have no such IDs. Text retention alone says little about links, tag validity, order, form fields, signatures or the quality of a description. All six methods retained the number of pages. The absence of a structure tree means the alternatives were unavailable through that tree. Bytes may still exist elsewhere.

[merge.json](merge.json) contains the ten ordered lists, input hashes, individual page comparisons, version identifiers and results for all 60 outputs. [merge.py](merge.py), [combine.cjs](combine.cjs) and [merge.swift](merge.swift) show the exact operations. [Both tiny cards](cards.py) use only basic PDF drawing commands, standard font references and three marked items on each page.

### Repeat locally

Start in `paper/` with a current Python environment, Poppler's `pdftoppm` and `pdfunite` on the path. Each `--examples` argument should reference a new folder.

```sh
python -m pip install pypdf==7.3.1
python study/cards.py --verify
python study/merge.py --verify --examples local-merges
python study/primary.py
```

The second script above exercises pypdf and pdfunite by default. The last requires qpdf 12.4.3. For all six methods, supply [the verified PDFBox app jar](https://pdfbox.apache.org/download) and the folder of an installed pdf-lib 1.17.1. Add Java, Node.js, Ghostscript and the macOS Swift compiler. Omit any optional switch to skip its method.

```sh
python study/merge.py --verify --examples all-merges \
  --box /path/to/pdfbox-app-3.0.8.jar \
  --pdf-lib /path/to/node_modules/pdf-lib --gs --pdfkit
python tests/merges.py all-merges
```

The final check needs Playwright and browsers. It opens the standalone page offline with each output and the corresponding originals. The 60 merges produced the expected Figure texts and page numbers in Chrome 159, Firefox 162 and WebKit 27.2. The four qpdf joins are handled separately above. [Browser tests](../tests/browser.py) include the distinct first-input case.

## What a compiler can miss

A separate experiment uses an original illustration labeled **40 m**. With LuaLaTeX, acmart 2.22 and `\DocumentMetadata{lang=en-US,tagging=on}`, the seven versions render identically. The rows below count two *specific* missing-description diagnostics. Other warnings can occur.

| Text in source | acmart item warning | tagpdf missing alternative | Figure `/Alt` |
| --- | ---: | ---: | --- |
| Neither | 1 | 1 | `bridge.pdf` |
| [Long description, 40 m](../demo/legacy.tex) | 0 | 1 | `bridge.pdf` |
| [Image alt only, 40 m](../demo/alt.tex) | 1 | 0 | 40 m |
| [Both 40 m](../demo/both.tex) | 0 | 0 | 40 m |
| [Long description 40 m, image alt 14 m](../demo/clash.tex) | 0 | 0 | 14 m |
| Both 14 m | 0 | 0 | 14 m |
| A blank long description | 0 | 1 | `bridge.pdf` |

The last wrong but identical pair is a useful negative control. A text comparison alone cannot catch it. Compare [the drawing](../demo/bridge.pdf), [a consistent export](../demo/both.pdf) and [a conflicting export](../demo/clash.pdf).

[tags.py](tags.py) runs the seven variants in four groups, using LuaLaTeX and pdfLaTeX, with and without tagging. It compares *all pages within each group*. The untagged runs lacked structure trees. The tagged pdfLaTeX runs had an extra blank page here. The [maintainer recommends LuaLaTeX for tagging](https://github.com/borisveytsman/acmart/issues/628). See [tags.json](tags.json) for all 28 cases and within-group render hashes.

[compile_cases.py](compile_cases.py) separately checks 54 untagged documents with one element each. Six layouts include ordinary, starred, teaser and appendix figures and two table layouts. Nine treatments cover omission, empty arguments, whitespace, comment only, short text alone, a placeholder, a repeated caption, a description, and short plus long. We used both engines and acmart 2.16 and 2.22, for 216 cases. Each group of 54 had the same four item warnings and corresponding summary warnings, all for the four figure layouts with no `\Description`. A blank argument did not trigger either of those diagnostics. [results.json](results.json) stores the four group settings and their common case rows.

Use a trusted TeX Live installation with both engines, the standalone class, Poppler and the Python dependency above. The scripts check the class bytes and compile only their own fixed sources, twice for the articles, with shell escape disabled. The two paths below stand for unmodified TeX Live distribution copies matching the recorded hashes. Each release may also be tested from its installed location by omitting `--class-file`. The [class](https://ctan.org/pkg/acmart) is separate.

```sh
python study/tags.py --class-file /path/to/2.22/acmart.cls --verify
for version in 2.16 2.22; do
  for compiler in lualatex pdflatex; do
    python study/compile_cases.py --engine "$compiler" \
      --class-file "/path/to/$version/acmart.cls" --jobs 2 --verify
  done
done
```

The [class description check](https://github.com/borisveytsman/acmart/blob/22e65235b65ecd68b91f40241df0e9d1b2e4050e/acmart.dtx#L4132) and [the instructions about image alt](https://github.com/borisveytsman/acmart/blob/22e65235b65ecd68b91f40241df0e9d1b2e4050e/acmart.dtx#L1455-L1496) address different parts of the workflow. Keep all fields requested by your venue. For example, [CHI 2027](https://chi2027.acm.org/publication-ready-author-instructions/) asks for descriptions of figures and tables including the appendix. Check your sources, submission forms, HTML and PDF proofs in their own contexts. See [SIGCHI's author guide](https://sigchi.org/resources/guides-for-authors/accessibility/).
