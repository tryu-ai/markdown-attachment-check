# What came along?

**You split two packing slips. Did both customers just get both notes?**

[Open the offline-capable checker](https://tryu-ai.github.io/markdown-attachment-check/split/) · [中文](README.zh.md) · [Ten extraction recipes](study/) · [Single HTML file](index.html)

[![Two original garden slips and both text attachments in each single-page output](card-en.png)](https://tryu-ai.github.io/markdown-attachment-check/split/)

A one-page PDF can still carry a document-wide attachment. A different split can drop the note you needed. Test the exact workflow you use before sending a real batch.

## Try two slips

1. Open the checker and choose **Extract pages**. Download the three files or run the local check. The original contains two pages and two text attachments. Each one-page output contains both notes.
2. Choose **Start empty**. Same original. This time each output carries zero notes.
3. Choose **Pin to pages**. This changes the source. Put each note on its own page as a file attachment annotation, then repeat the second extraction method. Each output now has its matching note.

These are small generated documents. Their bodies look the same under the [controlled rendering check](study/). Some readers hide attachments or show only the document-level list.

## Check a batch

Choose one or more outgoing PDFs. Optionally supply the original. Compare the resulting destinations with the intended distribution. Shared terms may belong in every file. A customer-specific note probably does not.

- Every nonempty byte sequence gets a temporary C number using SHA-256. Renaming does not change the match. Saving a different version can. One file listed twice in the same PDF counts as one destination.
- The report shows where each item occurs, which readable contents appear only on one side and when the same name has different contents. The original is excluded from repeat counts.
- Names start hidden for your own files. Showing names affects only the screen. A local JSON export omits source text, names, stable hashes and payloads. It still contains positions, sizes and counts.
- A listed attachment that yields no bytes is a separate finding. In six outputs from our PDFKit program we could see a name and could not retrieve the file. Treat incomplete reads as unresolved.
- Keep original data and use trusted files. The page processes PDFs in a disposable local worker. No uploads, analytics, account or network access are needed. It does not change documents or launch attachments. Clear the selection before handing the device to anyone else.

**Scope.** The reader checks the catalog's embedded-file name tree and file attachment annotations exposed by PDF.js 6.5.438. Files reachable only through an associated-file entry, nested objects, multimedia, links, page text, signatures, metadata, earlier revisions and unreferenced bytes can escape this check. The [associated-only fixture](demo/associated.pdf) has a file outside the two lists. The report can help identify a mismatch. It cannot certify a document as safe to send or redact it.

Up to 60 PDFs including the original, 25 MiB per PDF, 96 MiB combined. The review covers up to 1,200 pages and 400 attachment references. Limit decoded data to 16 MiB per attachment and 80 MiB per batch. Decoding can allocate memory before these limits are checked. The browser stops a job after 45 seconds without progress. Use a current browser with Web Crypto, workers and gzip decompression.

## Local CLI and reproducibility

From this directory, use Node 22.14+ and the dependency lock already used by [Figure Text](../paper/). Tested with Node 26.

```sh
(cd ../paper/build && npm ci --ignore-scripts)
node audit.mjs --source demo/catalog.pdf demo/copy-1.pdf demo/copy-2.pdf
node audit.mjs --strict --source demo/page.pdf demo/pin-1.pdf demo/pin-2.pdf
node --test tests/reader.test.mjs
node build.mjs
```

File 0 is the optional original. Files 1 onward are the outputs in argument order. The CLI returns 2 for incomplete checks or invalid input. In strict mode it returns 1 for repeated contents, changed names, different contents under one name, or differences against the supplied original. Otherwise it returns 0. A shared attachment can trigger review even when intentional. Raw file paths supplied to a CLI can appear in shell history.

[Browser tests](tests/browser.py) use Playwright for Chromium, Firefox and WebKit. Run `python3 tests/browser.py` after installing the test browsers. [Study instructions](study/) include an optional cross-check of the reader against all 100 regenerated outputs. [NOTICE](NOTICE) lists bundled third-party code and licenses.
