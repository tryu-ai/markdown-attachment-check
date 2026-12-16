export function guide(zh) {
  const t = (en, cn) => (zh ? cn : en);
  const repo = "https://github.com/tryu-ai/markdown-attachment-check";
  const link = (href, text) =>
    '<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + text + "</a>";
  const guide = repo + "/tree/main/study";
  const faq = (q, a) => "<details><summary>" + q + "</summary><p>" + a + "</p></details>";
  return `<section class="learn" id="study">
  <div>
    <div class="eyebrow"><i></i>${t("Public experiment", "公开实验")}</div>
    <h2>${t("Keep the folders,<br>keep the context.", "先分目录，再合并。")}</h2>
    <p>${t(
      "We simulated putting the images in each multilingual course into one folder, with one file per name. Even keeping the most used version changes thousands of references. Separating translations first makes a difference.",
      "模拟把每套多语言课程的图片收进一个目录。每个名字只保留引用最多的那一份，数千处引用会换成别的内容。先按翻译目录分开，差别很大。",
    )}</p>
    <div class="more">${link(guide, t("Recount the references ↗", "复算引用数 ↗"))}</div>
  </div>
  <div class="chart">
   <div class="toggle" role="group" aria-label="${t("Public courses", "公开课程")}">
    <button id="study-both" aria-pressed="true">${t("Both courses", "两套课程")}</button>
    <button id="study-data" aria-pressed="false">${t("Data science", "数据科学")}</button>
    <button id="study-ml" aria-pressed="false">${t("Machine learning", "机器学习")}</button>
   </div>
   <div aria-live="polite">
    <div class="barname"><span>${t("One folder per course", "每门课合成一个目录")}</span><b id="flatValue">7,675</b></div>
    <div class="track" aria-hidden="true"><div id="flatBar" style="width:50.87%"></div></div>
    <div class="barname"><span>${t("Group by translation first", "先按翻译目录分组")}</span><b id="localValue">56</b></div>
    <div class="track" aria-hidden="true"><div id="localBar" class="cool" style="width:0.371%"></div></div>
    <p class="fine">${t("Minimum changed targets across ", "在 ")}<strong id="studyTotal">15,087</strong>${t(
      " local image references. A simulated merge using Microsoft’s public courses. The original courses are unchanged.",
      " 处本地图片引用中，至少会改变的数量。使用微软公开课程模拟合并，保留原课程不动。",
    )}</p>
   </div>
  </div>
 </section>
 <section id="guide">
  <div class="helptext">
   <div class="eyebrow"><i></i>${t("Field guide", "使用说明")}</div>
   <h2>${t("Before you delete a copy", "删掉副本之前")}</h2>
   <p class="tutorial">${t("Keep the untouched export. Check an image, a document and a recording in the new app yourself.", "保留原始导出包。在新应用里亲自试开一张图、一份文档和一段录音。")}</p>
   <p class="tutorial"><a href="index.html" download="${zh ? "still-attached-zh" : "still-attached"}.html">${t("Save this checker offline ↓", "保存离线检查页 ↓")}</a> · <a id="sampleZip" href="data:application/zip;base64,__EXAMPLE__" download="still-attached-example.zip">${t("Sample ZIP ↓", "示例压缩包 ↓")}</a></p>
  </div>
  <div>
   <p class="tutorial">${link("https://tryu-ai.github.io/markdown-attachment-check/bookmarks/" + (zh ? "zh/" : ""), t("Changing browsers? Bring over only the missing bookmarks ↗", "换浏览器？找出并补回漏掉的书签 ↗"))}</p>
   <p class="tutorial">${link("https://tryu-ai.github.io/markdown-attachment-check/split/" + (zh ? "zh/" : ""), t("Splitting a PDF? Check what each page carries ↗", "拆分 PDF 后，每一页带走了哪些附件？本地核对 ↗"))}</p>
   <p class="tutorial">${link("https://tryu-ai.github.io/markdown-attachment-check/paper/" + (zh ? "zh/" : "") + "#merge", t("Merging PDFs? Test whether figure descriptions survive ↗", "合并 PDF 后，图像描述还在吗？用两张卡试试 ↗"))}</p>
   ${faq(
     t("Which folder should I choose?", "该选哪个文件夹？"),
     t(
       "Unzip your export locally. Choose the parent folder that holds both the Markdown notes and the files they use. Compare the original with your reorganized copy, or check one folder for missing paths and exact filename conflicts before combining files. The example uses two original illustrations. The checker never previews your files.",
       "在本机解压，选择同时包含 Markdown 笔记和附件的上级文件夹。用原目录比对整理后的副本，或在合并前用一个目录检查路径和重名冲突。样例中展示的是两张原创插画，检查器不会预览你的文件。",
     ),
   )}
   ${faq(
     t("Moving out of Mem?", "正在从 Mem 迁出？"),
     t(
       "For the My Computer export choose the directory containing notes/, collections/ and attachments/. Check export-report.md if present. Choose audio at export time if you need the original sound. Mem announced read-only access from December 18, 2026 and shutdown on January 15, 2027. No access to your account is needed here. ",
       "导出到 My Computer 后，选择包含 notes/、collections/ 和 attachments/ 的目录。若有 export-report.md，请打开核对。需要原声时，记得导出时勾选录音。Mem 公告说明 2026 年 12 月 18 日转为只读，2027 年 1 月 15 日关闭。本页不需要访问账号。",
     ) +
       link("https://help.mem.ai/migration/save-a-copy", t("Official export guide", "官方导出指南")) +
       " · " +
       link("https://get.mem.ai/blog/mem-is-shutting-down", t("Dates", "时间表")),
   )}
   ${faq(
     t("How do you pair the notes?", "怎样配对笔记？"),
     t(
       "The surrounding text and the order of supported link types must match after masking the YAML header and replacing links. First we match the same note path. For moved notes we also accept unique templates with at least 12 non-space characters in the unmatched paths. We compare the files at corresponding attachment positions by SHA-256. Reordering links, editing a file or converting its format can change a match. Missing paths and name hints are separate from verified copies.",
       "去除开头的 YAML 信息并替换支持的链接后，正文和引用类型顺序需要一致。优先配对路径相同的笔记。移动后的笔记需在待匹配路径中模板唯一，并保留至少 12 个非空白字符。每处附件按顺序比较 SHA-256。调整顺序、编辑或转码都可能改变结果。仅文件名相似的候选会单独标出。",
     ),
   )}
   ${faq(
     t("What can this miss?", "哪些情况可能漏掉？"),
     t(
       "Checks standard relative Markdown file links, referenced images and simple Obsidian wiki links. Letter case matters. Short wiki paths must identify one file. Skips remote files, embedded HTML, custom plugins, and hidden folders. Checks local note links for a path, without comparing their contents. No check can prove a complete export. ",
       "检查标准 Markdown 相对路径、引用式图片和简单的 Obsidian 双链，区分大小写。双链短路径必须能唯一定位。跳过远程文件、HTML 嵌入、自定义插件和隐藏目录。笔记间的本地引用只检查路径。仅凭导出目录无法证明原资料已全部导出。",
     ) +
       link(
         repo + (zh ? "/blob/main/README.zh.md" : "#scope"),
         t("Details and supported files ↗", "完整范围与支持的文件 ↗"),
       ),
   )}
   ${faq(
     t("What is read on my device?", "会在我的设备上读取什么？"),
     t(
       "Folder selection gives this page access to the files you choose. It reads note text, the referenced attachments needed for a comparison, and possible matches of the same size when looking for an original. No network requests, uploads, analytics, persistent storage or file edits during a check. The detailed report contains paths. Counts only omits paths and hashes. Clear releases the selection.",
       "选择文件夹后，浏览器会允许本页读取你选中的文件。本页解析笔记，按需读取要对比的附件，找原件时也会检查同体积候选。检查时不联网、不上传、不统计访客、不持久化存储、不改写文件。明细包含路径，数字汇总省略路径与内容指纹。点击清空释放选择。",
     ),
   )}
   ${faq(
     t("Folder too large?", "目录太大怎么办？"),
     t(
       "Use a current desktop browser or the Node.js command line. Each selection allows 80,000 file entries, 128 MiB of UTF-8 notes, up to 3 MiB per note and 120,000 references and flags. Individual attachments can be hashed up to 128 MiB, with a 12 GiB total per side. Check a smaller self-contained subtree if needed.",
       "建议使用新版桌面浏览器或 Node.js 命令行。每侧最多 80,000 个文件条目、128 MiB UTF-8 笔记、单篇 3 MiB、引用与提示合计 120,000 条。附件内容比对限单个 128 MiB、每侧合计 12 GiB。可按包含完整引用的子目录分批检查。",
     ),
   )}
  </div>
 </section>`;
}
