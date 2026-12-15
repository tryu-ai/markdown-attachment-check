# Figure Text

**Page two shows stairs. Why does its description say “bridge”?** See the hidden text in a PDF, compare it with its parts or review an author's LaTeX source. Everything runs in your browser, including the two-card test.

[Open the checker](https://tryu-ai.github.io/markdown-attachment-check/paper/) · [Try a merge](https://tryu-ai.github.io/markdown-attachment-check/paper/#merge) · [中文](README.zh.md) · [Reproduce the experiments](study/)

[![The bridge on the page spans 40 metres. The old description in the PDF still says 14 metres.](preview.png)](https://tryu-ai.github.io/markdown-attachment-check/paper/)

## Test your merger in a minute

1. Download the two cards from the [merge test](https://tryu-ai.github.io/markdown-attachment-check/paper/#merge). Or use [the arch](demo/arch.pdf) and [the steps](demo/steps.pdf).
2. Combine them using your usual software. Open the resulting PDF in the checker and select **Use the two built-in cards**.
3. Look for both descriptions, once each, on their matching pages. Inspect the pictures too.

Try three actual outputs without installing anything. At 115 dpi every page renders identically to its input in our experiment. The text changes.

| Two-page PDF | Reading Figure entries per page with PDF.js 6.5.438 | Walking the document structure with pypdf 7.3.1 |
| --- | --- | --- |
| [A](demo/kept.pdf) | Arch, steps | Both descriptions |
| [B](demo/flat.pdf) | Neither | No structure tree |
| [C](demo/partial.pdf) | Arch, arch | Only the arch |

In C the two pages share a structure key. Switching which card is primary changes which text repeats. Many readers handle incomplete tagging differently. [Commands and limits](study/#one-tagged-merge-two-readings).

## Review your own documents

- **One PDF.** Look at the Figure entries by page. Check blank, repeated and file-like descriptions. A Figure with no child entries on that page deserves a second look. The page can contain images that have no corresponding Figure.
- **Multiple PDFs.** Select the final file and an older version or up to 20 parts. Compare the occurrences of each nonempty text. A rewritten sentence produces a decrease and an increase. An unchanged count cannot detect all swaps.
- **LaTeX.** Choose an extracted folder, selected `.tex` files or a pasted fragment. Check the main file and any scan notes. Compare captions, `\Description[short]{long}` and `\includegraphics[alt={...}]`. Include the PDF to find exact text matches, even after floats move. Tables have separate review rows.
- **Your copy.** Download a counts-only JSON or a complete local text report. The latter includes file names, source fragments and descriptions. The copy button collapses whitespace and retains TeX commands. Review before reusing text.

The source reader follows literal `\input` and `\include` references in the selected files. It recognizes figures, tables, starred floats, teasers, margin and sideways variants and `\appendix`. Custom macros, branches, nested environments, nonstandard comments, code examples and generated content can change the result. An author can choose a different short text for good reasons. Follow the submission venue's instructions and review the publisher's proof separately.

### What the results cover

The browser uses the [page structure API](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html) of PDF.js. Its Figure text can include an ActualText fallback. It can omit or repeat entries. The reader inspects structure, without rendering pages, reading the image pixels or running the document's scripts. Check the actual document with assistive technology. Neither a text match nor a blank checklist establishes accessibility or publication readiness.

For a local copy, use **Save offline** or open [index.html](index.html) in a recent browser. Standalone files include the examples, code and notices. No uploads, analytics, server, account or TeX installation. Use trusted local inputs, an up-to-date browser and your document handling rules. Downloads and clipboard copies stay outside the tool's clear button.

PDFs together may contain up to 600 pages and 96 MiB. The reader limits each side to 3,000 Figure entries and the combined alternative text to 4 million characters. Source input is limited to 400 UTF-8 files, 6 MiB and 1,800 floats. Complex inputs and runs longer than 90 seconds can stop early with a message.

## A small check for a build

Run these commands from `paper/` with Python 3.10+ in an isolated environment.

```sh
python -m pip install pypdf==7.3.1
python check.py demo/kept.pdf
python check.py demo/partial.pdf
python check.py demo/kept.pdf --before demo/arch.pdf demo/steps.pdf
```

The first and third return 0. The middle one returns 1. Supply your own file and `--before` inputs to check a merge in your workflow. Without that option the baseline is the two cards. JSON contains counts and status only.

The CLI walks the document's structure from the root. It counts direct `/Figure` roles, tries `/Alt` and then `/ActualText`, and checks the page count and repeated page structure keys within a file. It skips role mapping. Exit 0 requires matching page and nonempty text counts, no blank Figure entries and no repeated page keys. Exit 1 means review the output. Exit 2 indicates unreadable input or an incomplete baseline. Run only on trusted documents in a bounded environment. Use the browser for page-by-page inspection.

## Build and test

Use Node.js 24+ and the locked packages. We used Node.js 26.0.0.

```sh
cd build
npm ci --ignore-scripts --no-audit --no-fund
node build.mjs
cd ..
node --test tests/tex.test.mjs
python -B tests/fixtures.py
```

For browser tests install Playwright with its Firefox and WebKit binaries plus Chrome. Run `python tests/browser.py`. To check generated merges, see [study](study/). The tests use local examples, temporary files and a stub clipboard. Contributions are easiest to verify with a small original example and an expected result. Use synthetic input when [reporting a discrepancy](https://github.com/tryu-ai/markdown-attachment-check/issues).

[Apache-2.0](../LICENSE) · [Notices](NOTICE) · [PDF.js license](build/PDFjs-LICENSE.txt) · [Third-party notices](build/THIRD_PARTY.txt) · [Check Markdown attachments](../README.md)
