// Static bilingual shell. All user data goes through text nodes in app.mjs.
export function page(zh) {
  const t = (a, b) => (zh ? b : a);
  const title = t(
    "Still Attached? · Compare Markdown folders and check attachments",
    "图还对吗？ · 检查 Markdown 附件，比较迁移前后两份文件夹",
  );
  const description = t(
    "Find broken image links, catch swapped attachments and locate the original file after a Markdown or Obsidian move. Works locally in one offline HTML file.",
    "检查 Markdown 或 Obsidian 笔记的附件。合并前发现同名冲突，迁移后找出错配、断链和改名后的原件。打开离线网页即可使用。",
  );
  const lang = t("en", "zh-CN"),
    base = "https://tryu-ai.github.io/markdown-attachment-check/",
    here = base + (zh ? "zh/" : ""),
    repo = "https://github.com/tryu-ai/markdown-attachment-check";
  const guide = repo + "/tree/main/study";
  const icon =
    '<svg width="34" height="34" viewBox="0 0 36 36" fill="none"><rect x="1" y="1" width="34" height="34" rx="10" fill="#145c55"/><path stroke="#fff8e6" stroke-width="2.5" stroke-linecap="round" d="M22 10h-8a5.5 5.5 0 0 0 0 11h4m-4 5h8a5.5 5.5 0 0 0 0-11h-4"/><circle cx="24.5" cy="10" r="2.5" fill="#ffb782"/></svg>';
  const folder =
    '<svg viewBox="0 0 28 24" width="27" height="23" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.65"><path d="M2 20V3a1 1 0 0 1 1-1h7l3 3h11a1 1 0 0 1 1 1v3H6L3 21h20l3.5-12H24"/></svg>';
  const lock =
    '<svg viewBox="0 0 18 19" width="15" height="16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 8V6a4 4 0 1 1 8 0v2M9 11v3"/><rect x="2" y="8" width="14" height="9" rx="2.1"/></svg>';
  const external = 'target="_blank" rel="noreferrer noopener"';
  const site = t("Still Attached?", "图还对吗？");
  function picker(id, header, no) {
    return `<div class="slot" id="box-${id}">
   <button type="button" class="pick" id="pick-${id}" aria-describedby="picked-${id}">
     <span class="place"><span>${no}</span> <span id="title-${id}">${header}</span></span>
     <span class="folder">${folder}<span id="picked-${id}">${t("Choose folder", "选择文件夹")}</span></span>
   </button>
   <input hidden type="file" id="input-${id}" webkitdirectory multiple aria-label="${header}"/>
 </div>`;
  }
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; script-src 'sha256-__HASH__'; worker-src blob:; child-src blob:; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'">
<meta name="description" content="${description}">
<meta name="theme-color" content="#f8f7f2">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${here}">
<meta property="og:image" content="${base}${zh ? "preview-zh" : "preview"}.png">
<meta property="og:image:alt" content="${t("Two files named cover.svg. One shows a lighthouse and one shows a bridge.", "两份同名文件，一张是灯塔，另一张是桥。")}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${here}">
<link rel="alternate" hreflang="en" href="${base}">
<link rel="alternate" hreflang="zh-CN" href="${base}zh/">
<link rel="alternate" hreflang="x-default" href="${base}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '))}">
<title>${title}</title>
<style>__CSS__</style>
</head>
<body>
<header class="header wrap">
 <a class="logo" href="#start" aria-label="${site}">${icon}<b>${site}</b></a>
 <nav aria-label="${t("Navigation", "导航")}">
   <a href="#guide" class="navhelp">${t("How it works", "使用说明")}</a>
   <a href="index.html" id="save" class="save" download="${zh ? "still-attached-zh" : "still-attached"}.html">${t("Save offline", "保存离线版")} <span>↓</span></a>
   <a href="${repo}" ${external} class="code">GitHub <span>↗</span></a>
   <a class="lang" id="language" href="${t("zh/index.html", "../index.html")}" lang="${t("zh-CN", "en")}">${t("中文", "English")}</a>
 </nav>
</header>
<main class="wrap" id="start">
<section class="stage">
 <div class="intro">
   <span class="eyebrow"><i></i>${t("Markdown attachment checker", "Markdown 附件检查")}</span>
   <h1>${t("The link works.<br><em>Right picture?</em>", "链接还在，<br><em>图还对吗？</em>")}</h1>
   <p class="lede">${t("Check a folder for broken links and name conflicts. Compare two copies to spot swapped files and find the originals.", "合并前，查断链和重名。迁移后，比对两份笔记，找出配错的附件，定位原件。")}</p>
   <div id="picker">
    <div class="toggle mode" role="group" aria-label="${t("Check type", "检查方式")}">
     <button id="pair" aria-pressed="true">${t("Compare two folders", "迁移后比对")}</button>
     <button id="single" aria-pressed="false">${t("Check one folder", "合并前检查")}</button>
    </div>
    <div class="slots" id="slots">
     ${picker("prior", t("Original", "原文件夹"), "A")}
     ${picker("current", t("After the move", "迁移后的文件夹"), "B")}
    </div>
    <div id="support">${t("Choose or drop unpacked folders with your .md files and attachments.", "选择或拖入解压后的文件夹，需包含 .md 文件和附件。")}</div>
    <div id="controls" class="runrow" hidden>
      <button class="primary" id="run">${t("Check attachments", "开始检查")} <span>→</span></button>
      <button class="quiet" id="clear">${t("Clear", "清空")}</button>
    </div>
    <div class="progress" id="progress" role="status" aria-live="polite"></div>
    <div id="error" role="alert"></div>
    <div id="privacy">${lock}<span>${t("Files stay on this device. Nothing is edited.", "只在本机读取，不上传，不改动文件。")}</span></div>
   </div>
 </div>
 <section class="demo" aria-labelledby="trylabel">
  <div class="demotop"><h2 id="trylabel">${t("Try an example", "试试样例")}</h2>
    <div class="toggle say" role="group" aria-label="${t("Example", "样例")}">
     <button id="show-swap" aria-pressed="true">${t("Swapped", "配错图")}</button><button id="show-move" aria-pressed="false">${t("Renamed", "改了名")}</button><button id="show-missing" aria-pressed="false">${t("Broken link", "断了链")}</button>
    </div>
  </div>
  <div class="board" id="board">
   <div class="noteline"><span class="noteicon" aria-hidden="true"></span> <span id="exampleNote">01-lighthouse.md</span><span id="demoLine">L3</span>
   <button id="nextNote" aria-label="${t("View the other note", "查看另一篇笔记")}">1 / 2 <span>→</span></button></div>
   <div class="scene">
    <figure class="prev"><figcaption>${t("Before", "迁移前")}</figcaption>
     <div class="photo"><img width="360" height="236" id="preImg" alt=""><code id="oldFile">cover.svg</code></div>
    </figure>
    <div class="exchange" aria-hidden="true">→</div>
    <figure class="post"><figcaption>${t("After", "迁移后")}</figcaption>
     <div class="photo"><img width="360" height="236" id="postImg" alt=""><div hidden class="absent" id="absent">?</div><code id="newFile">cover.svg</code></div>
    </figure>
   </div>
   <div class="demofoot" aria-live="polite">
     <div id="exIcon" aria-hidden="true">≠</div>
     <div><strong id="verdict">${t("Checking both notes…", "正在检查两篇笔记…")}</strong><p id="verdictText"></p></div>
   </div>
  </div>
  <button class="detailJump" id="inspect" disabled>${t("Inspect example report", "查看样例报告")} <span>↓</span></button>
  <div id="demoError" role="status"></div>
 </section>
</section>
<noscript>${t("Turn on JavaScript to run local checks.", "本地检查需要启用 JavaScript。")}</noscript>
<section id="report" hidden tabindex="-1">
 <div class="reportBar">
   <div><div class="eyebrow"><i></i><span id="typeReport"></span></div>
     <h2 id="headline"></h2>
   </div>
   <div class="exports">
    <button class="smallbutton" id="summary">${t("Counts only", "只保存数字")} ↓</button>
    <button class="smallbutton" id="details">${t("Details with paths", "保存含路径明细")} ↓</button>
    <button class="quiet" id="dismiss">${t("Close", "关闭")}</button>
   </div>
 </div>
 <p id="scope"></p>
 <div class="focus" id="insight" hidden></div>
 <div class="reviewbar"><div id="filters" role="group" aria-label="${t("Results", "结果分类")}"></div>
 <input type="search" id="search" autocomplete="off" spellcheck="false" maxlength="150" placeholder="${t("Find path", "按路径查找")}" aria-label="${t("Find path", "按路径查找")}"></div>
 <div id="list"></div>
 <div id="pagination">
  <button class="smallbutton" id="back">← ${t("Previous", "上一页")}</button>
  <span id="pageInfo" aria-live="polite"></span>
  <button class="smallbutton" id="next">${t("Next", "下一页")} →</button>
 </div>
 <p class="fine">${t("Review changes before deleting anything. An edit or conversion can also change the bytes. Some missing items may never have made it into the original export.", "删除前请人工核对。编辑、转码也会改变文件内容。有些遗漏可能在第一次导出时就已发生。")}</p>
</section>
<!-- HELP -->
__GUIDE__
</main>
<footer class="wrap"><span>© 2026 tryu-ai</span>
 <a href="${repo}" ${external}>${t("Source & CLI", "源码与命令行")} ↗</a>
 <a href="${repo}/blob/main/LICENSE" ${external}>Apache 2.0</a>
 <details><summary>${t("Parser licenses", "解析器许可")}</summary><pre>__LEGAL__</pre></details>
</footer>
<script>__SCRIPT__</script>
</body>
</html>`;
}
