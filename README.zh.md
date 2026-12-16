# 图还对吗？

**两张图都在，链接也都能打开。为什么灯塔变成了桥？** 给 Markdown 和 Obsidian 用户的附件检查器。一个网页即可离线运行。需要反复检查时也可以用命令行。

[打开中文版](https://tryu-ai.github.io/markdown-attachment-check/zh/) · [只查一个文件夹](https://tryu-ai.github.io/markdown-attachment-check/zh/#one) · [English](README.md) · [复算公开实验](study/)

**换浏览器？** [导出 8 条，导入 8 条，怎么少了 2 条？](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/zh/) 用 Markdown 或原书签对照新浏览器导出的实际列表，[只补缺的书签](bookmarks/README.zh.md)。附命令行工具和桌面 Firefox 复验。

**要拆分 PDF？** [核对每份文件带走了哪些附件](https://tryu-ai.github.io/markdown-attachment-check/split/zh/)，对照原件找漏项和重复内容。附[十种拆法的对照](split/study/README.zh.md)和命令行工具。

**要合并 PDF？** [试试这两张卡](https://tryu-ai.github.io/markdown-attachment-check/paper/zh/#merge)，看看台阶会不会也被描述成拱桥。[图像描述复查](paper/README.zh.md)可以在本地对照 PDF 原件、合并结果和 LaTeX 源稿。

[![文件都叫 cover.svg，左边是灯塔，右边是桥。](preview-zh.png)](https://tryu-ai.github.io/markdown-attachment-check/zh/)

把两篇笔记里的图片路径互换，文件夹里的图片依然齐全，断链检查也能通过。这个工具会**按引用位置对比附件内容**，如果发生变化，继续在新目录里找与原件内容相同的副本。

## 先用两张图试一试

打开网页，点击「查看样例报告」，展开一行就能看到原件去了哪里。还可以点 [改了名](https://tryu-ai.github.io/markdown-attachment-check/zh/#move) 或 [断了链](https://tryu-ai.github.io/markdown-attachment-check/zh/#missing) 看另外两种结果。插图内置，无需选取私人笔记。

想断网使用，点「保存离线版」，断开网络后再打开保存的文件。也可以从仓库下载后直接打开 [zh/index.html](zh/index.html)。无需账号、安装插件或联网加载脚本。检查时不会上传文件、记录分析数据、展示笔记正文或打开你的图片。

1. 解压[示例压缩包](https://tryu-ai.github.io/markdown-attachment-check/example.zip)，也可以直接使用仓库里的 [example](example/)。
2. 左边选 `before`，右边依次试 `swap`、`move` 或 `missing`，点击「开始检查」。
3. 换成自己的资料时，每侧都选**同时包含笔记和附件的上级目录**。保留原件，逐项查看内容变化、未配对的笔记和跳过的条目。

| 和 `before` 比 | 迁移后路径可用 | 内容相同 | 内容不同 | 在新位置找到原件 |
|---|---:|---:|---:|---:|
| 互换 `swap` | 2/2 | 0 | 2 | 2 |
| 改名 `move` | 2/2 | 2 | 0 | 0 |
| 断链 `missing` | 1/2 | 1 | 0 | 1 |

找原件时，先筛大小，再对照 SHA-256。普通 Markdown 链接还能看到候选相对路径。修改前打开文件确认，保留原来的页码、小节等标记。点击「清空」释放选择。「只保存数字」省略路径和哈希值。**明细和完整 JSON 有文件路径，请留在本地。**

## 合并前也能用

「合并前检查」选择 `before`，两份不同的插图都叫 `cover.svg`。若同名只留一份，至少一处引用会变。内容相同的副本不会计作这种冲突。

我们拿两套公开的多语言课程模拟了这个操作。**15,087** 处能定位的本地图片引用中，每门课每个文件名只留引用最多的那一版，至少有 **7,675** 处会指向不同内容。先按翻译目录分组，再应用同一规则，降到 **56** 处。每张图片单独搬并正确更新引用，**15,087** 处全部保留。参见[原始版本、对照和复算步骤](study/)。这两套课程专门选来测试重名情况。数字仅对应模拟操作。

## 命令行

使用近期版本的 Node.js，在本目录运行。已包含解析器，无需安装依赖。

```sh
node cli.mjs --zh example/before
node cli.mjs --zh example/before example/swap
node cli.mjs --counts example/before example/missing
node cli.mjs --strict example/before example/move
node --test tests/*.test.mjs
```

`--counts` 输出汇总，`--json` 带逐行明细，`--no-search` 关闭原件搜索。目录名以短横线开头时，在目录前加 `--`。默认成功完成返回 0。加 `--strict` 后，发现问题、模拟冲突、原引用不可用而现在可用、跳过或排除条目、没有可核对的附件时返回 1。参数或运行错误返回 2。返回 0 只覆盖支持的检查。

## 检查范围

- **配对**。去掉以 `---` 开头、`---` 或 `...` 结束的头部，统一换行，把支持的链接连同标签按顺序替换成「附件」或「笔记」标记，已使用的引用定义也替换成标记。其余文本要相同。优先比同路径笔记。若两篇笔记的路径都没在另一侧出现，模板在双方这类候选中各自唯一，且标记外至少保留 12 个非空白 UTF-16 单元，也可配对。附件按位置比较。调整顺序、有意修改、压缩转码或模板雷同都会影响判断。
- **路径**。支持 UTF-8 的 `.md`、`.markdown` 和 `.mdown`。检查 Markdown 相对路径图片、引用式图片、常见附件链接和 `![[coast/cover.svg|320]]` 等简单双链。双链短路径需唯一匹配。Markdown 路径解码一次，区分大小写。名称歧义、拼写、重复编码和可能以库为根目录的路径会尽量给出候选。新目录中的笔记互链只查路径。
- **文件**。普通链接和副本搜索支持图片、PDF、录音、视频、办公文件、压缩包等[这些扩展名](src/links.mjs)。图片语法也可能指向其他后缀。哈希只能比对字节。远程资源、HTML 嵌入、元数据、代码示例、特定插件语法、隐藏路径、`node_modules`、`__MACOSX` 不在检查范围。部分语法会直接忽略。未配对的笔记需人工核对。搜索只在识别到的同大小附件里进行，最多显示前三条匹配路径。
- **每侧上限**。80,000 个文件条目，路径长 2,048 个 UTF-16 单元，单篇笔记 3 MiB，笔记合计 128 MiB，引用与提示合计 120,000 条。附件哈希单个 128 MiB，合计 12 GiB。请选静止不变的解压目录。命令行跳过符号链接，每个被排除的目录算一项。浏览器的文件选择器可能只提供部分文件。

从 Mem 迁出时，按[官方导出说明](https://help.mem.ai/migration/save-a-copy)保留完整原始包，按需选择录音，若有 `export-report.md` 则核对报告。注意接收方的范围，[有的导入工具明确跳过附件](https://betterstacks.com/import/mem)。本工具读取本地 Markdown 文件夹，无法证明源资料已全部导出。

[构建与测试](README.md#build-and-test) · [Apache-2.0](LICENSE) · [第三方解析器 MIT 声明](third_party/NOTICE.txt)

欢迎用自拟的一行 Markdown、虚构的目录结构和预期结果[提交问题](https://github.com/tryu-ai/markdown-attachment-check/issues)。请勿粘贴个人路径、真实笔记或工作资料。
