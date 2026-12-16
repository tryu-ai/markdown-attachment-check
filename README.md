# Still Attached?

**Both links open. Did a lighthouse turn into a bridge?** Compare the files behind your Markdown links before deleting an export. Works offline in one HTML file, with a Node.js CLI for repeat checks.

[Try the two pictures](https://tryu-ai.github.io/markdown-attachment-check/) · [Check one folder](https://tryu-ai.github.io/markdown-attachment-check/#one) · [中文](README.zh.md) · [Reproduce the study](study/)

**Changing browsers?** [Eight bookmarks in, eight out, two missing](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/). Compare Markdown or an old bookmarks file against a new export. [Bring over only the missing copies](bookmarks/README.md). Includes a local CLI and a Firefox round-trip test.

**Splitting a PDF?** [Check where the attachments went](https://tryu-ai.github.io/markdown-attachment-check/split/). See which files traveled with each page and compare the outputs to the original. [Ten extraction methods](split/study/) and a local CLI are included.

**Working with PDFs?** [Merge these two test cards](https://tryu-ai.github.io/markdown-attachment-check/paper/#merge) and see if the stairs turn into an arch in the figure text. [Figure Text](paper/) checks PDF merges and LaTeX source locally.

[![Still Attached compares two links to files named cover.svg. The lighthouse and the bridge have traded places.](preview.png)](https://tryu-ai.github.io/markdown-attachment-check/)

A folder diff can say every picture survived. A link checker can say every path opens. Swap the two destinations in the notes and both statements are still true. This tool **compares the bytes at each paired attachment position** and looks for the original elsewhere in the new folder.

## Try it without sharing a note

Open [the checker](https://tryu-ai.github.io/markdown-attachment-check/) in a desktop browser. Click **Inspect example report** and expand a row. Switch between [a safe rename](https://tryu-ai.github.io/markdown-attachment-check/#move) and [a broken link](https://tryu-ai.github.io/markdown-attachment-check/#missing). The two drawings are built in.

For an offline check, click **Save offline**, disconnect and open the saved HTML. Or open [index.html](index.html) directly from a checkout. No account, installation, external scripts, analytics or upload. The page never renders your Markdown, images or documents.

1. Unpack the [sample ZIP](https://tryu-ai.github.io/markdown-attachment-check/example.zip) or use the [example folders](example/).
2. Choose `before` on the left. On the right, choose `swap`, `move` or `missing`. Run the check.
3. For your own files, select the parent folder containing **both** the notes and their attachments on each side. Keep the untouched source. Review changed files, unpaired notes and skipped items before editing any links.

| Compare with `before` | Working paths after | Same bytes | Different bytes | Original found elsewhere |
|---|---:|---:|---:|---:|
| `swap` | 2/2 | 0 | 2 | 2 |
| `move` | 2/2 | 2 | 0 | 0 |
| `missing` | 1/2 | 1 | 0 | 1 |

Search uses matching size and SHA-256. For plain Markdown the report also shows a relative path to a matching copy. Check the file and keep any page or section suffix. **Clear** releases the selection. **Counts only** omits paths and hashes. The text report and full JSON include paths. Keep them local.

## Before merging folders

With **Check one folder**, choose `before`. Two references use the name `cover.svg` for different files. Keeping only one version must change at least one reference. Identical copies with the same name are safe for this specific test.

We tried that rule on two public multilingual courses. Across **15,087** resolved image references, keeping the most referenced byte version per filename in each course would change **7,675**. Applying the same rule within translation groups brings it down to **56**. Moving every file with its own destination preserved all **15,087**. [See the inputs, controls and simulations](study/). The courses were chosen for a stress test. The counts describe those simulated moves only.

## Repeat a check

With a current Node.js release, run from this directory. The CLI includes the parser. It needs no package installation.

```sh
node cli.mjs example/before
node cli.mjs example/before example/swap
node cli.mjs --counts example/before example/missing
node cli.mjs --strict example/before example/move
node --test tests/*.test.mjs
```

Use `--json` for rows, `--counts` for aggregate JSON, `--zh` for Chinese text and `--no-search` to skip the copy search. Put `--` before a folder name starting with a dash. By default a completed check returns 0. With `--strict` it returns 1 on findings, simulated conflicts, changes from an unresolved original, skips, exclusions or no attachment coverage. Invalid input and runtime errors return 2. Exit 0 only describes the supported checks.

## Scope

- **Pairing.** We recognize a leading `---` header through a closing `---` or `...` line. After dropping it and normalizing line endings, the surrounding text must match. Supported links, including their labels, become ordered attachment or note markers. Used reference definitions become markers too. Same relative note path first. For moved notes, both paths must be absent on the opposite side and the template must be unique among those candidates, with at least 12 non-whitespace UTF-16 units outside the markers. Attachments compare in order. Reordering, compression, intentional edits or coincidentally identical templates can change the interpretation.
- **Paths.** UTF-8 `.md`, `.markdown` and `.mdown`. CommonMark relative image destinations, reference images, supported file links and simple Obsidian links such as `![[coast/cover.svg|320]]`. Short wiki paths require a unique exact suffix. Markdown URLs are decoded once. Exact case matters. Ambiguity, near spellings, extra escaping and root-relative alternatives receive hints when available. Note links in the current folder are checked for a path only.
- **Files.** Ordinary links and copy search cover [these extensions](src/links.mjs), including common images, PDF, recordings, videos, office files and archives. Image syntax may also reference other extensions. The checker cannot establish visual identity or verify that an app imported everything. It skips remote assets, HTML embeds, metadata, code examples, plugin-specific syntax, hidden paths, `node_modules` and `__MACOSX`. Some unsupported syntax will produce no row. An unpaired original note cannot prove that its attachment was lost. The copy search covers recognized local attachments of a matching size and shows at most three paths.
- **Limits per folder.** 80,000 file entries, paths up to 2,048 UTF-16 units, 3 MiB per note, 128 MiB of note input, 120,000 references and flags. Hashing up to 128 MiB per file and 12 GiB in total. Use a stable unpacked folder. The CLI skips symbolic links and counts excluded directories once. Browser directory pickers vary in what they expose. A detailed report can contain sensitive names even if the notes themselves are never displayed.

Leaving Mem? Follow the [official export instructions](https://help.mem.ai/migration/save-a-copy). Include audio if needed, check `export-report.md` if present and keep the entire original. Check what the receiving app actually imports. [Some importers explicitly skip attachments](https://betterstacks.com/import/mem). This checker works on local Markdown folders. It does not sign into any service.

## Build and test

```sh
(cd tooling && npm ci --ignore-scripts --no-audit --no-fund && node parser.mjs)
node tooling/example.mjs
python3 -I tooling/sample-zip.py
node tooling/build.mjs
node --test tests/*.test.mjs
```

Optional [browser tests](tests/browser.py) use Python Playwright with its Chromium, Firefox and WebKit browsers installed. Run `python3 tests/browser.py`. They use only the included example and temporary synthetic files, with the browser offline. The two HTML pages are standalone builds. The preview images are screenshots of the built-in example.

Found a case we miss? A tiny made-up directory tree with one line of Markdown and the expected result is enough for an [issue](https://github.com/tryu-ai/markdown-attachment-check/issues). Leave out real paths, work files and personal notes.

Original code and example art are available under [Apache-2.0](LICENSE). The bundled Markdown parser and its dependencies retain their [MIT notices](third_party/NOTICE.txt).
