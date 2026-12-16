# Same total, missing bookmarks

[Eight-link example](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/) · [Plan](plan.md) · [Results](results.json) · [Input generator](fixtures.py)

## What happened

Four invented pairs have the same number of entries on each side but a shortage of **34 occurrences** in total. Checking only whether each original URL exists would miss 19 of those gaps. Another copy remained under a different folder.

| Synthetic case | A | B | Missing with no matching URL | Short a copy | Extra in B | Folder differences | Firefox spelling changes in B |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Eight bookmarks | 8 | 8 | 1 | 1 | 2 | 1 | 1 |
| Clean transfer | 20 | 20 | 0 | 0 | 0 | 0 | 4 |
| Same URLs in six folders, selected copies replaced | 120 | 120 | 0 | 18 | 18 | 0 | 20 |
| Titles and folders changed | 20 | 20 | 0 | 0 | 0 | 20 | 4 |
| All folders flattened | 120 | 120 | 0 | 0 | 0 | 120 | 24 |
| Remove fragment identifiers | 20 | 20 | 7 | 0 | 7 | 0 | 3 |
| Keep only the part before the first question mark | 20 | 20 | 7 | 0 | 7 | 0 | 3 |
| Every entry present twice | 20 | 40 | 0 | 0 | 20 | 0 | 8 |

All differences between A and B were introduced **in the fixtures before import**. The Firefox desktop importer preserved every tested destination, title and path under the study's comparison rule. The last column counts raw URL spellings that changed during a native import and export of B. Typical changes include case, default ports and percent-encoding. Its sum is 67. The field `rewritten` in the JSON instead compares matched entries of A to the export of B. These have different denominators.

## Was the smaller recovery sufficient?

For each case with a shortage, two new profiles received combined files. One received B plus the selected missing entries. One received B plus all of A. Check the original URL counts against each re-export.

| Case | Added with gaps only | Added with full source | Original occurrences still missing in either branch | Extra beyond A after gaps only | Extra beyond A after full list |
| --- | ---: | ---: | ---: | ---: | ---: |
| Eight bookmarks | 2 | 8 | 0 | 2 | 8 |
| Repeated across folders | 18 | 120 | 0 | 18 | 120 |
| Fragments removed | 7 | 20 | 0 | 7 | 20 |
| Query removed | 7 | 20 | 0 | 7 | 20 |
| Total | 34 | 168 | 0 | 34 | 168 |

Both covered the originals. Adding the 34 missing entries leaves the existing 34 extras untouched. Appending all 168 originals adds 134 more copies. With unrestricted additions this follows from the counts. The useful test is whether the selected entries survive writing, import and export. A real browser may merge or rename folders or suppress duplicates when importing into an existing profile. These tests use a single combined file per fresh profile and **do not measure that behavior**.

The cases are a deliberately hard set of examples, with reused fixtures. They cannot estimate typical data loss. The [Arc export guide](https://resources.arc.net/hc/en-us/articles/25583851606039-How-Do-I-Export-My-Data-from-Arc) describes the list but supplies no tested input for this suite. The native runs used Playwright's desktop Firefox 162.0 on macOS. App checks ran in Chrome, Firefox and WebKit. Only Firefox served as a native bookmark destination.

## Reproduce

From the parent `bookmarks` directory, use Python 3.11+ and Node.js 20+. Supply an absolute path to a trusted desktop Firefox executable, such as the binary in Playwright's Firefox distribution. The test uses the Firefox startup HTML importer, temporary profiles and headless screenshots of blank local pages. Each temporary profile sets `browser.places.importBookmarksHTML` and `browser.bookmarks.autoExportHTML`. It is discarded after the run. The script reads only the generated files and database in that directory. Use new work directories for the results.

```sh
node --test tests/check.cjs
python build.py --check
python study/native.py "$FIREFOX" /tmp/bring-rest-first
python study/finish.py "$FIREFOX" /tmp/bring-rest-first
cmp study/results.json /tmp/bring-rest-first/results.json
```

`native.py` creates eight files, each made solely from the synthetic fixture set. It imports each into a fresh profile, checks the stored bookmark rows and parses the exported HTML independently in Python. `compare.cjs` reads the two lists using the exact comparison engine in the web tool. `finish.py` verifies recovery contents with a separate URL counter and runs the two append strategies through new profiles for the four cases with gaps. Two consecutive fresh runs of the final suite gave the same aggregate JSON. Browser-generated dates and identifiers are excluded.

To also test the actual downloaded full and missing-only files, install Playwright and its three browser engines. Use `--channel chrome` on the first command if using installed Chrome instead of Chromium.

```sh
python tests/browser.py --output /tmp/bring-rest-downloads
python study/downloads.py "$FIREFOX" /tmp/bring-rest-downloads
```

Three engines × two languages × two files give 12 checks. The import script verifies each download matches the known fixture before passing it to Firefox. For the browser tests the program also reopens the saved page offline. Neither these files nor the test harness should be pointed at an existing personal profile.

[Desktop Firefox HTML import](https://support.mozilla.org/en-US/kb/import-bookmarks-html-file) · [URL serialization](https://url.spec.whatwg.org/) · [Matching limits and CLI](../README.md)
