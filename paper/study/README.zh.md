# 同一份 PDF，怎么会读出两种结果？

[亲自试试](https://tryu-ai.github.io/markdown-attachment-check/paper/zh/#merge) · [英文实验和全部复现命令](README.md) · [工具说明](../README.zh.md)

一张卡画着单拱桥，另一张卡画着四级台阶。用平时的软件把两张卡合成一份文件，再找两段图像描述，看它们是否在正确的页面上。

我们读到过[合并报告和封面后找不到描述的反馈](https://community.adobe.com/questions-9/retain-alt-text-when-combining-pdf-files-in-acrobat-pro-1298713)，也读到过[导出后仍然出现旧描述的反馈](https://indesign.uservoice.com/forums/601180-adobe-indesign-bugs/suggestions/49640696-alt-text-and-field-descriptions-tooltips-do-not-ex?category_id=419779)。下面只测自制材料和列出的版本与命令，未测试这两份反馈涉及的商业软件。

## 一座拱桥出现了两次

[成稿 C](../demo/partial.pdf) 中，第一页是拱桥，第二页是台阶，两页的 `/StructParents` 都是 0。父树中只有一个对应的键。

- 用 pypdf 7.3.1 从 `/StructTreeRoot` 向下读，只有一个 Figure，文字写的是拱桥。
- 用 PDF.js 6.5.438 分别读每页的结构，两页都返回了拱桥的文字。第二页返回的 Figure 下没有子条目。
- 交换两份输入在命令中的位置，两页又都返回台阶的描述。用空文档当主输入时，两个顺序都没有生成结构树。

使用 [qpdf 12.4.3](https://github.com/qpdf/qpdf/releases/tag/v12.4.3)，从 `paper/demo/` 运行以下命令。

```sh
qpdf --deterministic-id arch.pdf --pages . steps.pdf -- first.pdf
qpdf --deterministic-id steps.pdf --pages . arch.pdf -- second.pdf
qpdf --deterministic-id --empty --pages arch.pdf steps.pdf -- empty.pdf
python ../check.py first.pdf
```

最后一行预期返回 1。将生成的文件与内置卡片对照，即可复查按页读取的差异。[四次合并脚本](primary.py)和[结构记录](primary.json)另列于此。按 [qpdf 的说明](https://qpdf.readthedocs.io/en/stable/cli.html#page-selection)，主输入会影响文档层面的信息。另见 [qpdf 的相关讨论](https://github.com/qpdf/qpdf/issues/490)和 [PDF.js 的结构读取实现](https://github.com/mozilla/pdf.js/blob/v6.5.438/src/core/struct_tree.js)。

这四次独立于下表。所有页面在 Poppler 26.07.0、115 dpi 的设置下都和各自原件渲染一致。实际读屏软件如何处理不完整的标签，仍需单独测试。

## 六种合并方式，各跑十组

| 所测操作 | 每页像素都相同 | 成稿有结构树 | 保留全部图像文字及次数 |
| --- | ---: | ---: | ---: |
| Apache PDFBox 3.0.8 `merge` | 10/10 | 10/10 | 10/10 |
| pypdf 7.3.1 `PdfWriter.append` | 10/10 | 0/10 | 0/10 |
| Poppler 26.07.0 `pdfunite` | 10/10 | 0/10 | 0/10 |
| pdf-lib 1.17.1 `copyPages` | 10/10 | 0/10 | 0/10 |
| macOS 26 PDFKit，插入新文档 | 0/10 | 0/10 | 0/10 |
| Ghostscript 10.07.1 `pdfwrite` | 0/10 | 0/10 | 0/10 |

页数都对。像素列要求整组每一页在 115 dpi 下经 `pdftoppm` 渲染后逐字节一致。细微字体渲染差异也会让整组记为不同。文字列只对比从结构根读到的 Figure 替代文字和出现次数，忠实保留一段错话也算保留。没有结构树时，不能通过这棵树读取那些文字，文件里还可能有残留数据。

先试一对文件，再做顺序、重复、两段不同描述、无标签图片插在开头、中间或末尾的对照，最后增加图案不同、无元素 ID 的拱桥和台阶。PDFBox 在八组含两份带标签 LaTeX 稿件的合并中报告了重复 ID。文字留下来仍需检查顺序、结构和实际图片。这批样本彼此相关，不能推算真实文档的出错频率。

[逐组合并记录](merge.json)包含十组输入的顺序、散列、版本、每页对比和文字结果。[主脚本](merge.py)、[JavaScript 部分](combine.cjs)和 [PDFKit 部分](merge.swift)给出具体操作。[两张小卡](cards.py)只使用基本绘图、标准字体引用和三个标记项。

从 `paper/` 开始，准备 Python 3.10+ 和 Poppler。先复现 pypdf 与 pdfunite 两组，再复查主输入的影响。最后一步需要 qpdf 12.4.3。

```sh
python -m pip install pypdf==7.3.1
python study/cards.py --verify
python study/merge.py --verify --examples local-merges
python study/primary.py
```

其他四种方式需要的选项和依赖见[完整说明](README.md#repeat-locally)。[浏览器测试](../tests/merges.py)将这 60 份合并件逐一连同原件送入离线页面。Chrome 159、Firefox 162、WebKit 27.2 返回的描述和页码均与预期一致。主输入实验的成稿 C 另有[浏览器测试](../tests/browser.py)。

## 图上 40 米，文字里 14 米

另一项实验使用同一张原创平桥图。在 LuaLaTeX、acmart 2.22、`\DocumentMetadata{lang=en-US,tagging=on}` 下，七种文件渲染一样。下表只统计两条特定的缺描述警告，其他警告仍可能出现。

| 源稿中的描述 | 模板的逐图警告 | tagpdf 图片缺少描述警告 | Figure 的 `/Alt` |
| --- | ---: | ---: | --- |
| 都没写 | 1 | 1 | `bridge.pdf` |
| [只写长描述 40 米](../demo/legacy.tex) | 0 | 1 | `bridge.pdf` |
| [只写 alt 40 米](../demo/alt.tex) | 1 | 0 | 40 米 |
| [两处都写 40 米](../demo/both.tex) | 0 | 0 | 40 米 |
| [长描述写 40 米，alt 写 14 米](../demo/clash.tex) | 0 | 0 | 14 米 |
| 两处都写 14 米 | 0 | 0 | 14 米 |
| 长描述只有空白 | 0 | 1 | `bridge.pdf` |

尤其要看倒数第二行。两段文字都错且彼此相同时，核对文字的一致性也发现不了。可直接看[图](../demo/bridge.pdf)、[两处都对的文件](../demo/both.pdf)和[两处冲突的文件](../demo/clash.pdf)。

[生成脚本](tags.py)在两种引擎下分别打开和关闭标签，每组七种，逐页比较同组内的渲染。没启用标签的两组没有结构树。启用标签的 pdfLaTeX 组多了空白页。[维护者说明标记功能当前支持 LuaLaTeX](https://github.com/borisveytsman/acmart/issues/628)。详见[28 项记录](tags.json)。

[另一组实验](compile_cases.py)每份文件放一个图表，六种位置或环境、九种描述状态，共 54 份。用 LuaLaTeX、pdfLaTeX 分别搭配 acmart 2.16 和 2.22，不启用标签，共 216 项。四组都只有四类图在完全省略 `\Description` 时触发指定逐图警告及相应汇总警告。空参数不会触发这两条警告。表格在这些样本中也没触发。[引擎版本、类文件散列及共同结果](results.json)。

[模板检查](https://github.com/borisveytsman/acmart/blob/22e65235b65ecd68b91f40241df0e9d1b2e4050e/acmart.dtx#L4132)和[图片 alt 说明](https://github.com/borisveytsman/acmart/blob/22e65235b65ecd68b91f40241df0e9d1b2e4050e/acmart.dtx#L1455-L1496)涉及不同环节。以 [CHI 2027](https://chi2027.acm.org/publication-ready-author-instructions/) 为例，作者需为正文和附录的图表提供描述。以会务方要求为准，分别核对源稿、提交表单、HTML 和 PDF 校样。另见 [SIGCHI 作者指南](https://sigchi.org/resources/guides-for-authors/accessibility/)。
