# 图像描述复查

**第二页明明画着台阶，怎么也读出了“拱桥”？** 这个离线工具可以逐页读出 PDF 的图像描述，对照合并前的几份原件，也可以核对 LaTeX 源稿。

[打开中文版](https://tryu-ai.github.io/markdown-attachment-check/paper/zh/) · [用两张卡测合并](https://tryu-ai.github.io/markdown-attachment-check/paper/zh/#merge) · [English](README.md) · [复现实验](study/README.zh.md)

[![图上是 40 米的平桥面，PDF 中的旧描述却写着 14 米的弧形桥面。](preview-zh.png)](https://tryu-ai.github.io/markdown-attachment-check/paper/zh/)

## 一分钟试试自己的合并软件

1. 在[实验区](https://tryu-ai.github.io/markdown-attachment-check/paper/zh/#merge)下载两张卡，或者直接用[拱桥](demo/arch.pdf)和[台阶](demo/steps.pdf)。
2. 用自己平时的软件把它们合成一份 PDF。打开复查工具，选择成稿，勾选“用内置的两张测试卡作原件”。
3. 看两段描述是否都出现了一次，页码和图像是否对应。再核对图本身。

也可以直接打开下面三份真实输出。在我们使用的 115 dpi 渲染设置下，每一页的像素都和原件相同。

| 合并文件 | PDF.js 6.5.438 按页读取 Figure | pypdf 7.3.1 从文件的结构根向下读取 |
| --- | --- | --- |
| [A](demo/kept.pdf) | 拱桥、台阶 | 两段描述都有 |
| [B](demo/flat.pdf) | 都没读到 | 没有结构树 |
| [C](demo/partial.pdf) | 拱桥、拱桥 | 只有拱桥 |

C 的两页用了同一个结构索引。把台阶作为主文件再合并，两页又都返回了台阶的文字。不同阅读工具处理不完整标签的方式可能不同。[查看对照方法](study/README.zh.md)。

## 检查自己的文件

- **只有一份 PDF**　展开成稿条目，看是否有空白、重复、只剩文件名的文字。某条 Figure 在本页没有返回子内容时，要重点核对它属于哪一页。实际图片数可能多于或少于条目数。
- **新旧版本或多份合并**　选择一份成稿，再选旧版或最多 20 份原件。比较每段非空文字的次数。改写一句会显示一减一增。两段描述如果放错了图，次数也可能完全相同。
- **LaTeX 作者**　选解压后的项目文件夹、多份 `.tex` 文件，或粘贴片段。确认主文件和读取提示。逐条对照图注、`\Description[短描述]{长描述}` 和 `\includegraphics[alt={...}]`。加入成稿后可查找文字相同的条目，排版顺序改变也能比。表格单独列出。
- **保留结果**　可下载只含数字和状态的 JSON，或保存完整文字报告。后者包含文件名、源码片段和描述。复制文字时会合并空白，TeX 控制命令仍需人工处理。

源稿读取器只跟随所选文件中可直接定位的 `\input` 和 `\include`，支持常见图表、跨栏、导读图、边栏、横置和附录。自定义宏、条件、嵌套、特殊注释、代码示例和自动生成内容都可能影响识别。文字不同有时有合理原因。作者应按会议要求保留相应字段，另查出版方校样。

## 处理范围和隐私

浏览器按 [PDF.js 页面结构接口](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html) 逐页读取。缺少 Alt 字符串时可能返回 ActualText。有些内容会重复或读不到。工具不渲染用户选择的页面，不解析像素，也不执行 PDF 脚本。核对实际读屏效果、内容准确性和投稿要求仍需要人来判断。

点击“保存离线版”，或直接在新版浏览器打开 [zh/index.html](zh/index.html)。页面自带代码、样本和许可。无须上传、注册或安装 TeX。使用可信输入，遵守文件处理要求。“清空”不会删除设备上的下载和剪贴板副本。

PDF 合计最多 600 页、96 MiB，每侧最多 3,000 条 Figure，文字合计最多 400 万字符。源稿最多 400 份 UTF-8 文件、6 MiB、1,800 个图表环境。复杂度超限或运行超过 90 秒时会停止并提示。

## 在合并流程里重复检查

使用 Python 3.10+，在独立环境中进入 `paper/` 运行。

```sh
python -m pip install pypdf==7.3.1
python check.py demo/kept.pdf
python check.py demo/partial.pdf
python check.py demo/kept.pdf --before demo/arch.pdf demo/steps.pdf
```

三次检查分别返回 0、1、0。省略 `--before` 就用两张测试卡作原件。替换成自己的文件即可检查日常合并过程。命令行只输出数字与状态。

命令行从结构根向下读取直接标记为 `/Figure` 的元素，先看 `/Alt`，再看 `/ActualText`，比较页数和每段文字的次数，检查单份文件内重复的页结构索引。它不展开自定义角色映射。返回 0 表示本次非空对照的页数和文字次数一致、没有空 Figure 描述或重复页索引。1 表示需复核，2 表示无法读取或基准不完整。请在有资源限制的本地环境中检查可信文件，逐页定位可用浏览器。

[构建与测试](README.md#build-and-test) · [Apache-2.0](../LICENSE) · [许可说明](NOTICE) · [PDF.js 许可](build/PDFjs-LICENSE.txt) · [第三方声明](build/THIRD_PARTY.txt) · [检查 Markdown 附件](../README.zh.md)

欢迎用最小自制样本和预期结果[反馈差异](https://github.com/tryu-ai/markdown-attachment-check/issues)。请保留自己的真实材料。
