# 两张发货单，十种拆页方式

[试三组样例](https://tryu-ai.github.io/markdown-attachment-check/split/zh/) · [English](README.md) · [逐项数据](results.json) · [样例设计](plan.md)

[PDF.js 收到的请求](https://github.com/mozilla/pdf.js/issues/22774)希望抽取单页时可以选择省去文档级附件。我们用两份不同的说明复现了这个行为，再改变附件挂载位置和拆页方式。

**先从同一份[两页原件](../demo/catalog.pdf)抽第一页。** 用 qpdf 12.4.3 制作两个新文件。

```sh
qpdf ../demo/catalog.pdf --pages . 1 -- from-original.pdf
qpdf --empty --pages ../demo/catalog.pdf 1 -- from-empty.pdf
pdfdetach -list from-original.pdf
pdfdetach -list from-empty.pdf
```

第一份列出两个附件，第二份没有。[qpdf 手册](https://qpdf.readthedocs.io/en/stable/cli.html#page-selection)解释了主文档的作用。要做到两份说明各归各位，还需知道说明与页面的关系。把第二条命令的输入换成[按页挂附件的样本](../demo/page.pdf)，第一页只带走 `fern.txt`。

## 实测结果

数字表示一份单页输出中读到的、内容互不相同的附件数。每个格子对应两个单页，两个单页的数量都相同。同一内容同时出现在目录和页面只计一份。

| 拆页方法 | 文档 | 页面 | 混合 | 双重引用 | 无附件 |
| --- | ---: | ---: | ---: | ---: | ---: |
| PDF.js 6.5.438 · extractPages | 2 | 1 | 2 | 2 | 0 |
| Poppler 26.07.0 · pdfseparate | 2 | 1 | 2 | 2 | 0 |
| qpdf 12.4.3 · 原件为主文档 | 2 | 1 | 2 | 2 | 0 |
| pypdf 7.3.1 · 复制后删页 | 2 | 1 | 2 | 2 | 0 |
| qpdf 12.4.3 · 空白主文档 | 0 | 1 | 1 | 1 | 0 |
| qpdf 12.4.3 · --split-pages=1 | 0 | 1 | 1 | 1 | 0 |
| pypdf 7.3.1 · add_page | 0 | 1 | 1 | 1 | 0 |
| pdf-lib 1.17.1 · copyPages | 0 | 1 | 1 | 1 | 0 |
| PDFBox 3.0.8 · split | 0 | 1 | 1 | 1 | 0 |
| macOS 26.5.1 上的 PDFKit · insert | 0 | 0* | 0* | 0* | 0 |

文档组把两份说明列在附件目录。页面组在两张单各挂一份。混合组在各页说明外另挂一份全局共享文件。双重引用组将两份说明各列在文档目录和自己的页面。无附件组用作对照。

标星的 6 份单页里，[PDFKit 程序](split.swift)输出的文件可读到附件名，pypdf 提示字典异常，Poppler 无法存出对应的附件内容，PDF.js 也未返回内容。记为无法核对。这里没有测试 macOS 的「预览」应用。

全部 100 个输出都只有一张单，正文提取结果都能对应到正确的单号。在 Poppler 下隐藏批注、以 72 dpi 渲染，90 份页面正文与原页逐像素相同，PDFKit 程序的 10 份有差异。仅挂文档级附件的一组中，18 份正文图像一致，8 份带着两份说明，10 份没有带走任何说明。固定样例无法推算日常发生的概率。

## 复现

用 Python 3.11 或更高版本、pypdf 7.3.1 和 Poppler 工具，在本目录运行 `python3 check.py --out basic.json` 可核对三种基本方法。全量测试需另备 qpdf、Node、Java、PDFBox、Swift 与 macOS 的 PDFKit。[完整命令](README.md)可按本机工具选择。每次使用新的输出位置。

先按已知结构读目录和文件附件批注，再用 `pdfdetach` 按索引读取附件，核对内容的 SHA-256 摘要。逐项数据中的 `payloadsMatch` 只比较两种方法成功取出的内容，还需看 `popplerFailures` 与 `unreadable`。两轮独立运行的 JSON 逐字节一致。最后用 PDF.js 重读全部 100 份输出，按类型核对引用、不可读项和可读内容的摘要。输出 PDF 的生成时间和文档 ID 可能随重跑变化。

只检查两类可达引用。即便没有找到附件，也不能说明文件内任何地方都不再有对应字节。例子只使用自制的小文本文件，未测试任意文档的脱敏、加密、签名与嵌套附件。
