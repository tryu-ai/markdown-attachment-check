# What would break if we kept one image per filename?

[Try the checker](https://tryu-ai.github.io/markdown-attachment-check/#study) · [中文实验](https://tryu-ai.github.io/markdown-attachment-check/zh/#study) · [Recorded results and hashes](results.json)

Keep one version of each filename across a multilingual course, rewrite every reference to that version and all the paths can still open. **In two selected courses the best such choice would change 7,675 of 15,087 local image references.** Separate the translation folders first and the minimum falls to 56. Moving files while keeping distinct destinations preserved every reference.

Practical takeaway — when moving a wiki, keep subfolders or allocate a distinct path for each distinct file and update the links. After the move, check the files behind those links before discarding the original. A name alone cannot identify an attachment.

## The rule

Suppose three notes link to `a/cover.png` and one links to `b/cover.png`. The two pictures differ. If only one `cover.png` can survive and all four links must use it, choosing version A changes one reference. Choosing version B changes three. If the files have the same bytes the minimum is zero.

We group references by exact, case-sensitive filename and pool destinations with equal SHA-256. Each occurrence counts, including repeated links within a note. For each group, subtract the frequency of the most referenced byte version from the total. Sum over groups. This is a **lower bound under a specified constraint**. It assumes all links must resolve and forbids renaming or keeping separate copies with different bytes. It does not estimate a probability of failure.

## Results

Each row is computed independently. Course totals never pool names across projects. Commit links pin the inputs.

| Source | Markdown files | Image files | Resolved references | One per name | Split first | First path |
|---|---:|---:|---:|---:|---:|---:|
| [Data Science for Beginners](https://github.com/microsoft/Data-Science-For-Beginners/tree/644fce30889ced7576f678a36f5ccb9e5fe6aa50) | 3,924 | 10,193 | 8,981 | 5,102 | 10 | 5,521 |
| [ML for Beginners](https://github.com/microsoft/ML-For-Beginners/tree/85988824debace5f01a9fef79f1f5cb9f862f81a) | 5,582 | 8,801 | 6,106 | 2,573 | 46 | 2,737 |
| **Two courses** | **9,506** | **18,994** | **15,087** | **7,675** | **56** | **8,258** |
| [Electron](https://github.com/electron/electron/tree/f23f68dc5bc61ac3755da83e5bf7fe72bae6ab62) | 321 | 56 | 30 | 0 | 0 | 0 |
| [MkDocs](https://github.com/mkdocs/mkdocs/tree/2862536793b3c67d9d83c33e0dd6d50a791928f8) | 37 | 15 | 27 | 8 | 8 | 8 |
| [Vite](https://github.com/vitejs/vite/tree/c88b7c42d606c79af71a43bb9275f72fdd1145ab) | 83 | 190 | 13 | 0 | 0 | 0 |

**Split first** uses the source note's `translations/<directory>/` group or one catch-all group outside `translations/`. In each course, 56 groups have at least one matched reference. That variant is an exploratory follow-up after observing the initial counts. The **first path** column points every reference at the first available filename match among all included images, including unused images, sorted by normalized, case-sensitive UTF-16 relative path.

The two course trees contain 9,217 distinct image paths that are actually referenced. Across 248 conflicting within-course filenames, 8,654 occurrences refer to multiple versions. The figures in the table count **references**, including many translations. The MkDocs example comes from an integration test fixture. Electron and Vite are useful checks because the same procedure returns zero.

## How we selected and counted

We screened public Git trees for repeated image names across folders. The two multilingual teaching repositories were selected as stress tests, then three smaller documentation and software trees were checked for contrast. Translations share text and filenames. The two courses also share a publishing ecosystem. These are correlated cases. No original project was modified and the numbers do not describe actual corruption, private vaults, the behavior of any importer or the overall rate among public projects.

1. Keep `.md` and `.markdown` plus `.png`, `.jpg`, `.jpeg`, `.svg`, `.webp`, `.avif`, `.bmp`, `.gif`, `.heic`, `.tif` and `.tiff`, ignoring extension case. Drop symlinks, dot paths, `__MACOSX` and the [listed build and dependency directories](recount.mjs). Normalize included paths to NFC. Fail if two paths then coincide.
2. Count supported Markdown links and images only when they resolve to an included image. HTML, remote URLs, unmatched destinations and files without a supported reference do not contribute. This deliberately avoids making claims about missing files in the source. The script checks that the resolved sample has no wiki syntax.
3. Compute the minimum directly from the reference counts and SHA-256. Compare that number with the production single-folder checker. A separate [Python implementation](independent.py) parses the original notes with markdown-it-py and verifies both minima and the full multiset of `[note, target]` pairs by digest.
4. To test the two-folder checker, project each note to a fixed heading and the same ordered list of resolved references, one per line. Use the original file bytes. Try three in-memory transformations — move each asset to its own new path, use the chosen winner per name, then use one winner per name within each group. The last two keep every original file present so every changed target has a recoverable copy. This controls for note pairing and isolates destination changes. The product must match each expected count and locate every available original. These tests say nothing about notes with edited prose or copies that were actually destroyed.

## Reproduce

Use a current Node.js release. Download an exact tree linked above. Extract it into a clean directory without changing line endings. A full course archive can be large. The checker reads the files without running any code from those repositories. The pinned values and commit dates are in [results.json](results.json). There is no course content in this repository.

```sh
# Example with a small control. Run from the checker repository root.
revision=2862536793b3c67d9d83c33e0dd6d50a791928f8
curl -fL "https://codeload.github.com/mkdocs/mkdocs/zip/$revision" -o mkdocs-control.zip
python3 -I -m zipfile -e mkdocs-control.zip .
node study/recount.mjs --check --verify "mkdocs-$revision"
```

`--check` also runs the product checks. `--verify` requires an exact recorded manifest. To analyze a different tree, omit `--verify`. The study script assumes all included notes are readable and all supported resolved attachments in the filtered tree are plain Markdown image references. The [regular CLI](../README.md#repeat-a-check) is more flexible for other inputs.

The optional second check needs a Python environment with `markdown-it-py==4.0.0` installed.

```sh
python3 -I study/independent.py "mkdocs-$revision"
```

**Digests.** For each included file, append the JSON array `[normalized relative path, lowercase SHA-256]` and a line feed, in path order. Hash that UTF-8 stream with SHA-256 to get `manifest`. For `referenceManifest`, serialize `[note path, target path]` with a line feed for every occurrence, sort those full lines and hash the concatenation. Both use compact JSON, unescaped non-ASCII and UTF-16 sort order.

## 中文摘要

实验模拟「同名只保留一份，所有引用都指向它」。若三处引用红图、一处引用蓝图，两图同名但内容不同，保留红图最少也要改变一处。每门课独立计算，不会把不同课程混在一起。两套课程合计，按这个规则保留引用最多的一版，至少改变 7,675 处。先按笔记所在翻译目录分组再执行同样规则，变成 56 处。若为每个不同路径保留独立去处，更新引用后实测 15,087 处全部匹配。

这两套多语言课程是特意挑选的压力测试，同一图片在多处出现会重复计数。没有改动原课程，不能由此推算真实迁移事故率。其余三套对照中，MkDocs 的 8 处来自集成测试样例，Electron 和 Vite 为零。命令会核对固定版本和逐项模拟结果。另一套 Python 解析器可核对完整引用次数和两个下界。
