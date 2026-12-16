# Bring the Rest

**Eight in. Eight out. Two missing.** Compare an old bookmark list with an export from the new browser. Recover only the missing web links and copies.

[Check two files](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/#files) · [Try the eight bookmarks](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/#report) · [中文](README.zh.md) · [Firefox round trips](study/)

[![Eight original bookmarks, eight arrivals. Entries 03 and 04 were replaced by two extras.](cover.png)](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/)

## Before importing the whole list again

1. Save a backup. Keep your original file A. Export the bookmarks that are **actually in the destination browser** as HTML file B. See the [Firefox](https://support.mozilla.org/en-US/kb/export-firefox-bookmarks-to-backup-or-transfer) and [Chrome](https://support.google.com/chrome/answer/96816) guides.
2. [Open both files locally](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/#files). Review the rows under Missing, including links saved more than once. Uncheck anything you no longer want.
3. Download the selected bookmarks. Import this small HTML file with the destination browser's bookmark manager. Export B again and repeat the check.

**Moving from Arc?** Its [official export](https://resources.arc.net/hc/en-us/articles/25583851606039-How-Do-I-Export-My-Data-from-Arc) is a Markdown list. Try **Convert one**, inspect the folders and skipped lines, and save an HTML file. After the import, switch to **Compare two**. Save Easels separately. The [sunset notice](https://resources.arc.net/hc/en-us/articles/44412972248471-Arc-Sunset-Key-Dates-and-What-to-Expect) gives December 22, 2026 for desktop shutdown. The reader follows the public description and a limited line format. The Arc examples are synthetic. No live Arc account or private profile was used.

## How an equal count can fool you

[Start with eight entries](sample/trip.md). One link points to the lens section of a guide. A map is saved in two folders. In [the new list](sample/arrival.html), the guide lost its fragment, one map copy disappeared and an unrelated checklist joined the list. Another link moved folders and another changed title.

| Action if every addition is kept | Entries added | Originals covered | Entries in destination |
| --- | ---: | ---: | ---: |
| Leave it alone | 0 | 6 of 8 | 8 |
| Append all originals | 8 | 8 of 8 | 16 |
| Append missing copies | 2 | 8 of 8 | 10 |

Both extras stay in the destination. You decide whether to keep them. A browser can also wrap imports in a new folder or deduplicate them. Recheck the actual output.

## Formats and scope

- UTF-8, up to 32 MiB, 240,000 lines and 50,000 entries per file. Supported inputs include common Netscape bookmark exports with one anchor or folder heading per line, simple Markdown links under `#` headings and one HTTP(S) URL per line. Bullets and angle brackets work. See [the sample Markdown](sample/trip.md) and [its HTML equivalent](sample/trip.html).
- This is a list reader. Indentation does not create folders. Inline prose, complex link syntax, code blocks and unsupported items can be skipped. Review skipped lines before trusting a count. Empty folders, icons, tags, history, special browser data, non-web addresses and addresses with embedded sign-in details are outside the output. Titles fall back to hostnames. Reopening an earlier folder can produce repeated folder headings. Review the exported hierarchy.
- Matching uses the browser's [URL serialization](https://developer.mozilla.org/en-US/docs/Web/API/URL/href). Host spelling, default ports, dot segments and Unicode can change. A spelling change is reported. Parameters, order, tracking tags, page fragments, path case and a trailing slash on a nonempty path all matter. There are no network lookups to test availability or redirects.
- Each occurrence matches at most once. First reserve exact address, folder and title matches. Next prefer the same folder, then the same title, then file order. Missing copies are the positive count difference per serialized URL. If a saved link moved, it counts as present. The choice of folder for an unmatched copy can be ambiguous. Check before importing. Pre-existing destination entries also count.
- Use **Save offline** to keep a clean HTML copy. It contains code, samples and notices. The page processes input locally in a worker. Loading the hosted page and following external links go online. The downloadable count report has no URLs, titles or filenames. The recovery file contains full selected links and folder names, possibly including private query parameters. Keep it private. The tool never changes either source file.

## Command line

Run with Node.js 20+ from this directory. No package install. Use a fresh output path. JSON on standard output contains counts only.

```sh
node check.cjs sample/trip.md sample/arrival.html
node check.cjs sample/trip.md sample/arrival.html --save-missing missing.html
node check.cjs sample/trip.md --convert all.html
```

Exit 0 means no gaps or a completed conversion. Exit 1 means missing entries, including after a recovery file is written. Exit 2 means a file or usage error. Exit 3 means skipped items and no output file. Existing files are never overwritten. Additional links, title changes and moves are reported separately.

```sh
node --test tests/check.cjs
python build.py --check
python tests/browser.py
```

Building requires Python 3.11+. Browser checks use Playwright with Chromium, Firefox and WebKit. Pass `--channel chrome` to use installed Chrome. [Study and desktop import checks](study/) · [Apache-2.0](../LICENSE) · [Notice](NOTICE) · [Still Attached?](../README.md)
