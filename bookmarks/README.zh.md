# 只补漏掉的书签

**导出 8 条，导入 8 条，怎么少了 2 条？** 用新浏览器实际导出的书签核对原列表。缺一个地址，或同一地址少存了一份，都可以选中补回。

[本机核对](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/zh/#files) · [看八条示例](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/zh/#report) · [English](README.md) · [Firefox 复验](study/)

[![两边都是八条。03 和 04 没到，两条新书签刚好补齐了总数。](cover-zh.png)](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/zh/)

## 换浏览器时怎么用

1. 先备份。保留原来的书签 HTML、Markdown 或网址列表 A。再从目标浏览器导出一份当前书签 HTML，记作 B。[Chrome 导出方法](https://support.google.com/chrome/answer/96816?hl=zh-Hans) · [Firefox 导出方法](https://support.mozilla.org/en-US/kb/export-firefox-bookmarks-to-backup-or-transfer)
2. 打开[本机检查页](https://tryu-ai.github.io/markdown-attachment-check/bookmarks/zh/#files)选择两份文件。逐条看“缺项”，把不需要的取消勾选。地址对得上、只换了文件夹或标题的会单列。
3. 下载选中的缺项。用浏览器自带的书签导入功能载入这个小文件。保留原件，再导出 B 复核一次。

**从 Arc 迁移**时，按[官方方法](https://resources.arc.net/hc/en-us/articles/25583851606039-How-Do-I-Export-My-Data-from-Arc)导出 Markdown。先用“转换一份”生成 HTML，看预览、目录和跳过的行。导入后再用“核对两份”确认。画板需要单独保存。[官方通知](https://resources.arc.net/hc/en-us/articles/44412972248471-Arc-Sunset-Key-Dates-and-What-to-Expect)写明桌面版于 2026 年 12 月 22 日停用。本工具按公开格式和合成样例开发，尚未用真实 Arc 账号测试。

## 先玩一次八条的例子

[原来的八条](sample/trip.md)里，同一张地图在两个文件夹各存一份。另有一条直达镜头章节的链接。[新列表](sample/arrival.html)里，地图少了一份，镜头章节的定位消失，还多了一份打包清单。另外有改名和移动文件夹各一次。

| 假定追加的条目全都保留 | 增加的条数 | 原列表被覆盖 | 最终条数 |
| --- | ---: | ---: | ---: |
| 不处理 | 0 | 6 / 8 | 8 |
| 整份再导 | 8 | 8 / 8 | 16 |
| 只补缺项 | 2 | 8 / 8 | 10 |

多出的两条保留给用户判断。实际浏览器也可能给导入项加一层目录，或者自行去重。

## 文件与匹配规则

- 每份 UTF-8 文本最多 32 MiB、24 万行、5 万条。支持常见 Netscape 书签 HTML，每行一个锚点或目录标题。Markdown 支持一至六级井号标题、每行一个简单链接、尖括号网址或纯网址，可有列表符号。网址缺标题时用主机名。[示例 Markdown](sample/trip.md) · [对应 HTML](sample/trip.html)
- 缩进不产生目录。复杂 Markdown、正文、非网页地址、嵌入登录信息的网址、图标、空目录、标签、浏览历史等无法原样带走。多次返回同名文件夹可能生成重复目录。留意跳过数和下载后的结构。
- 按[浏览器标准化的 URL](https://developer.mozilla.org/en-US/docs/Web/API/URL/href)逐份匹配。默认端口、主机名大小写、点路径和中文编码可能自动变化，另列原写法变化。保留查询参数与次序、跟踪参数、页内定位，区分路径大小写、`/doc` 与 `/doc/`。不请求网页，也不判断重定向。
- 同一网址每一份只匹配一次。优先标题和路径都相同，其次同目录、同标题，最后按文件顺序。目标里本来就有的书签也参与匹配。目录变化会导致少存的副本归属不唯一，补回前请看一下。
- 保存离线版以后可断网使用。文件在本页处理，打开托管页面或外部链接会联网。纯计数报告不含网址、标题或文件名。补回文件带完整选中地址和文件夹，网址参数可能包含私人信息，请单独保管。

## 批量检查

在本目录用 Node.js 20 及以上版本运行，无需安装依赖。命令行只打印计数。指定输出路径时仅创建新文件。

```sh
node check.cjs sample/trip.md sample/arrival.html
node check.cjs sample/trip.md sample/arrival.html --save-missing missing.html
node check.cjs sample/trip.md --convert all.html
```

退出码 0 表示没有缺项或完成转换，1 表示有缺项，即使已生成补回文件也返回 1，2 表示读取、写入或参数错误，3 表示存在跳过项，命令行不会写出部分结果。[测试](README.md#command-line) · [Apache-2.0](../LICENSE) · [说明](NOTICE) · [返回笔记附件工具](../README.zh.md)
