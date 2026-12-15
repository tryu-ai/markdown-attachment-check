const source = "https://github.com/tryu-ai/markdown-attachment-check";
const link = (url, words) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${words}</a>`;
const section = (question, text) => `<details><summary>${question}</summary><p>${text}</p></details>`;
const art = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" viewBox="0 0 450 180" class="bridge">
 <defs>
 <pattern id="mesh" width="15" height="15" patternUnits="userSpaceOnUse"><path d="M0 15V0H15" fill="none" stroke="#d1e3d8" stroke-width="1.35"/></pattern>
 <pattern id="slant" width="7" height="7" patternTransform="rotate(35)" patternUnits="userSpaceOnUse"><path d="M2 0V7" stroke="#faf9f5" stroke-width="2"/></pattern>
 </defs>
 <rect x="0" y="0" width="450" height="180" rx="6" fill="url(#mesh)"/>
 <g stroke="#126459" stroke-width="1.35" fill="none">
 <path d="M106 43V82M344 43V82M106 60H344"/>
 <path d="M116 56L106 60L116 64M334 56L344 60L334 64"/>
 <path d="M33 136H131M319 136H417"/>
 </g>
 <g fill="#124f46">
 <path d="M58 88H392V96H58Z M58 96H106V136H58Z M344 96H392V136H344Z"/>
 </g>
 <path d="M58 96H106V136H58Z M344 96H392V136H344Z" fill="url(#slant)" opacity=".3"/>
 <path d="M57 85H393" stroke="#ce5025" stroke-width="4"/>
 <rect x="181" y="42" width="88" height="35" rx="6" fill="#f8f9f3"/>
 <text x="225" y="68" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="26" fill="#154f47">40 m</text>
</svg>`;
const cards = `<svg aria-hidden="true" viewBox="0 0 504 158" class="cards" focusable="false">
<g fill="#faf8ef" stroke="#c6d5c8" stroke-width="1.5">
<rect x="5" y="4" width="238" height="149" rx="8"/><rect x="261" y="4" width="238" height="149" rx="8"/></g>
<g fill="#0a5b4f"><path d="M57 101V61H191V101H154A30 30 0 0 0 94 101Z"/>
<path d="M319 108V95H350V82H381V69H412V56H443V108Z"/></g>
<g stroke="#0a5b4f" stroke-linecap="round" stroke-width="2.6"><path d="M48 107H200M64 113H184M81 119H167"/></g>
<g fill="#d74a22"><rect x="52" y="57" width="144" height="4"/><circle cx="428" cy="48" r="8"/></g>
<g font-family="monospace" font-size="13" fill="#1b4d43"><text x="24" y="30">01</text><text x="280" y="30">02</text></g></svg>`;
export function page(zh, license, notice) {
  const t = (e, c) => (zh ? c : e);
  const base = "https://tryu-ai.github.io/markdown-attachment-check/";
  const repo = source + "/tree/main/paper";
  const button = (id, title, mode = "quiet") =>
    `<button id="${id}" class="${mode}" type="button">${title}</button>`;
  const variant = (key, en, cn) =>
    `<button type="button" data-choice="${key}" aria-pressed="${key === "clash"}">${t(en, cn)}</button>`;
  const picker = (id, accept, text, attrs = "") =>
    `<label class="pick" for="${id}"><span>${text}</span><input type="file" id="${id}" accept="${accept}" ${attrs} aria-label="${text}"></label>`;
  return `<a class="skip" href="#check">${t("Skip to file check", "跳到文件检查")}</a>
 <header class="wrap top">
  <a href="#home" class="brand" aria-label="${t("Figure Text home", "图像描述复查首页")}"><span class="glyph" aria-hidden="true"><i></i></span>${t("Figure Text", "图像描述复查")}</a>
  <nav aria-label="${t("Page", "页面")}">
    <a class="wide" href="#evidence">${t("Experiment", "实验")}</a>
    ${link(repo, "GitHub ↗")}
    <a id="switch" lang="${zh ? "en" : "zh-Hans"}" href="${zh ? "../" : "zh/"}">${t("中文", "English")}</a>
    ${button("offline", t("Save offline ↓", "保存离线版 ↓"), "outline")}
  </nav>
 </header>
 <main id="home">
 <div class="wrap hero">
  <div class="intro">
    <p class="kicker"><i></i> ${t("Figure descriptions · Before and after export", "图像替代文字 · 导出前后核对")}</p>
    <h1>${t("40 m on the page.<br><em>14 m in the text.</em>", "图上是 40 米，<br><em>描述里却是 14 米。</em>")}</h1>
    <p>${t("A PDF can look perfect and carry an old description. Read its figure text, compare a merge or check a LaTeX draft.", "图换了，旧描述还在。打开成稿，看看 PDF 给每张图留下了什么文字。也能核对合并前的文件和 LaTeX 源稿。")}</p>
    <div class="actions"><a class="primary" href="#check">${t("Check my files", "检查我的文件")} ↓</a><a class="plain" href="#merge">${t("Try two test cards", "用两张卡测合并")} →</a></div>
    <p class="small">${t("In your browser · No upload · No account", "浏览器内处理 · 文件不上传 · 无需账号")}</p>
  </div>
  <section class="example box" aria-label="${t("Try a real PDF", "体验真实 PDF 样本")}">
    <div class="row"><b>${t("Same picture, four PDFs", "同一张图，四份 PDF")}</b><span class="mono" aria-hidden="true">FIG. 01</span></div>
    <div class="picks" role="group" aria-label="${t("Choose an export", "切换导出样本")}">
     ${variant("clash", "Stale text", "旧描述")}${variant("legacy", "Filename", "只剩文件名")}${variant("both", "In sync", "一致")}${variant("alt", "Alt only", "仅 alt")}
    </div>
    <div role="img" aria-label="${t("A flat bridge spans a 40 metre gap between two piers. Simplified view.", "示意图。两座桥墩间的平桥面跨越 40 米。")}">${art}</div>
    <div aria-live="polite" aria-atomic="true" class="sampleText">
      <span class="mono">${t("Inside this PDF", "PDF 中的图像文字")} · /Alt</span>
      <p lang="en" id="stored">Two tall pylons hold up a curved deck 14 metres long.</p>
      <p id="hint"></p>
    </div>
    <div class="row">${button("example", t("Inspect this pair →", "展开核对这对文件 →"), "text")}${button("down-example", t("PDF ↓", "下载 PDF ↓"), "text")}</div>
  </section>
 </div>
 <section class="lane" id="check">
  <div class="wrap">
   <div class="titlebar">
     <div><p class="kicker">${t("Local review", "本地复查")}</p>
     <h2 tabindex="-1" id="check-title">${t("What did the PDF keep?", "PDF 里留下了什么？")}</h2></div>
     ${button("clear", t("Clear files & results", "清空文件和结果"), "outline")}
   </div>
   <p class="lede">${t("Start with a PDF or LaTeX source. Add the original files for a comparison.", "可单独检查 PDF 或 LaTeX。要对比时，再选合并前的原件或源稿。")}</p>
   <div class="fields">
    <div id="drop" class="drop box">
     <h3>${t("Final PDF", "成稿 PDF")}</h3>
     <p>${t("Drop one exported file here or choose it below.", "把一份成稿拖到这里，或从本地选择。")}</p>
     <div class="actions">${picker("current", ".pdf,application/pdf", t("Choose PDF", "选择 PDF"))}${button("removePdf", t("Remove", "移除"), "text")}</div>
     <div id="finalname" class="fileline"></div>
    </div>
    <div class="orig box">
      <h3>${t("Compare with", "对比原稿")} <small>${t("Optional", "可选")}</small></h3>
      <p>${t("Use an earlier PDF or up to 20 parts of a merge.", "选旧版 PDF，或合并前的各份原件，最多 20 份。")}</p>
      <div class="actions">${picker("refs", ".pdf,application/pdf", t("Choose originals", "选择 PDF 原件"), "multiple")}${button("removeRefs", t("Remove", "移除"), "text")}</div>
      <div id="refnames" class="fileline"></div>
      <label id="pair-label" class="plaincheck"><input type="checkbox" id="pair"> ${t("Use the two built-in cards", "用内置的两张测试卡作原件")}</label>
    </div>
   </div>
   <details class="box source" id="tex-settings">
    <summary>${t("Check LaTeX source", "核对 LaTeX 源稿")} <span class="muted" id="texState"></span></summary>
    <div class="inside">
      <p>${t("Select UTF-8 .tex files. For subfolders, choose the extracted project directory. Only .tex files are read. Nothing is compiled.", "选择 UTF-8 编码的 .tex 文件。项目有子目录时可选择解压后的文件夹。仅读取 .tex 文件，不运行源码。")}</p>
      <div class="actions">${picker("sources", ".tex", t("Select .tex", "选择 .tex"), "multiple")}${picker("folder", ".tex", t("Choose folder", "选择文件夹"), "webkitdirectory multiple")}${button("removeTex", t("Clear source", "清空源稿"), "text")}</div>
      <p id="srcnames" class="fileline"></p>
      <label id="chooseRoot">${t("Main file", "主文件")} <select id="master"></select></label>
      <label class="pastelabel" for="paste">${t("Or paste a LaTeX fragment", "也可以粘贴一段 LaTeX")}</label>
      <textarea rows="4" id="paste" spellcheck="false" translate="no" autocomplete="off" autocapitalize="off" autocorrect="off" placeholder="\\begin{figure} … \\Description{…} … \\end{figure}"></textarea>
      <p class="small">${t("Use either the selected files or the text box. Comments and static includes are handled. Custom macros and branches need review.", "文件和粘贴内容请二选一。工具会处理常见注释和静态引用，自定义命令与条件分支需人工复核。")}</p>
    </div>
   </details>
   <div class="actions runbar">
    ${button("run", t("Read figure text", "读取图像描述"), "primary")}
    ${button("cancel", t("Stop", "停止"), "outline")}
    <span class="small">${t("PDFs together ≤ 96 MiB and 600 pages · TeX ≤ 6 MiB", "所有 PDF 合计最多 96 MiB、600 页 · TeX 最多 6 MiB")}</span>
   </div>
   <div id="status" role="status" aria-live="polite" aria-atomic="true"></div>
   <div id="problem" role="alert"></div>
   <section id="results" aria-labelledby="report-title" hidden>
     <h2 id="report-title" tabindex="-1"></h2>
     <div id="summary"></div><div id="review"></div>
   </section>
  </div>
 </section>
 <section id="merge" class="wrap kit">
  <div>
    <p class="kicker">${t("60 controlled merges", "60 次受控合并")}</p>
    <h2>${t("Can your merger keep both descriptions?", "你的合并工具能留下两段描述吗？")}</h2>
    <p>${t("Download the two cards and merge them in your own app. Select the result above and tick “Use the two built-in cards”. Look for one arch and four steps.", "下载两张卡，用自己的软件合成一份 PDF。上面选成稿，勾选“用内置的两张测试卡作原件”。核对一座拱桥和四级台阶的描述是否都还在。")}</p>
    <div class="actions">${button("cards", t("Get both cards ↓", "下载两张卡 ↓"), "primary")}${button("own", t("Test my merge ↑", "检查合并结果 ↑"), "text")}</div>
  </div>
  <div class="box card-box">
   <div role="img" aria-label="${t("Test pages. A bridge with one arch above three water lines. Four steps rising to an orange ball.", "两张测试卡。一座单拱桥下方有三条水纹，另一张有四级台阶和一个橙色小球。")}">${cards}</div>
   <p>${t("Three actual merges. Same pixels at 115 dpi. Which one describes the arch twice?", "三份真实成稿，115 dpi 下像素相同。哪一份把台阶也说成了拱桥？")}</p>
   <div class="actions">${button("showKeep", t("Open A", "成稿 A"), "outline")}${button("showFlat", t("Open B", "成稿 B"), "outline")}${button("showPartial", t("Open C", "成稿 C"), "outline")}</div>
  </div>
 </section>

<section id="evidence" class="wrap evidence">
  <div>
    <p class="kicker">${t("Read the experiment", "复查实验")}</p>
    <h2>${t("Same pixels. Different text.", "页面一样，文字不同。")}</h2>
    <p>${t("Of six tested ways to merge our files, three reproduced every page pixel for pixel at 115 dpi and left no structure tree in any of the ten outputs. PDFBox kept the figure texts in all ten. Eight had duplicate ID warnings.", "我们用 6 种方式合并 10 组自制样本。其中 3 种每页在 115 dpi 下像素都和原件相同，成稿却都没有结构树。PDFBox 在 10 组中都保留了图像文字，有 8 组提示标识重复。")}</p>
    <p class="small">${t("These are specific versions, options and small test files. A matching string cannot establish reading order, image identity or accuracy.", "结果限于所测版本、选项和小样本。即使文字都在，也要人来核对顺序、对应的图片和内容。")}</p>
    <div class="actions">${link(repo + "/study", t("Inputs, commands and results ↗", "输入、命令与结果 ↗"))}${button("bundle", t("LaTeX examples ↓", "LaTeX 样本 ↓"), "text")}</div>
  </div>
  <div class="matrix">
    <table><caption>${t("10 joins per method · Our files", "每种方式各 10 组 · 自制文件")}</caption>
    <thead><tr><th scope="col">${t("Method", "方法")}</th><th scope="col">${t("Same pixels", "像素一致")}</th><th scope="col">${t("Texts kept", "文字保留")}</th></tr></thead>
    <tbody>${[
      ["PDFBox", 10, 10],
      ["pypdf", 10, 0],
      ["pdfunite", 10, 0],
      ["pdf-lib", 10, 0],
      ["PDFKit", 0, 0],
      ["pdfwrite", 0, 0],
    ]
      .map(
        ([name, px, txt]) => `<tr><th scope="row">${name}</th><td>${px}/10</td><td>${txt}/10</td></tr>`,
      )
      .join("")}</tbody></table>
    <p class="small">${t("All pages match in a join. All Figure alternatives recur with the same counts. A pixel difference can be a tiny rendering change.", "按组计数。像素要求全部页面一致，文字要求所有 Figure 描述的内容和次数一致。细微渲染差异也算像素不同。")}</p>
  </div>
 </section>
 <section class="wrap faq">
   <h2>${t("How to read the result", "如何看结果")}</h2>
   <div>${section(t("What exactly does the PDF reader see?", "PDF 检查能读到什么？"), t("PDF.js 6.5.438 reads the structure tree exposed for each page. This tool lists Figure nodes and the alternative text PDF.js returns, including its ActualText fallback. One figure may appear on several pages. Decorative, untagged, custom or deeply nested elements may be invisible to this check. It does not render pages, count pictures, run a screen reader or certify accessibility.", "使用 PDF.js 6.5.438 逐页读取可见的结构树，列出 Figure 节点和返回的文字。缺少 Alt 字符串时，PDF.js 可能返回 ActualText。同一图可能跨页重复。装饰图、未标记、自定义或嵌套太深的内容可能看不到。工具不渲染页面、不统计实际图片数，也无法代替读屏测试或无障碍审计。"))}
    ${section(t("What if the text is missing?", "没读到文字时怎么办？"), t("Inspect the original. Enable tagged PDF export when your editor offers it, export again, and compare before and after each merge or compression step. Check the final copy with a structure viewer and assistive technology. If the text matches, still verify its facts and the image it describes.", "先查原件，导出时查看软件是否有保留 PDF 结构标签的选项。重新导出，在每次合并或压缩后对比。最后再用结构查看器和辅助技术检查。文字一致也要核对事实和对应图片。"))}
    ${section(t("What about LaTeX, ACM and TAPS?", "LaTeX、ACM 和 TAPS 有什么区别？"), t("A local PDF and the publisher’s version can differ. We check literal figure and table environments, captions, \\Description and image alt keys. No source is compiled. In a controlled acmart 2.22 example, conflicting text passed both specific missing-description warning checks. Keep the fields required by your venue. Review the publisher’s proof separately. ", "本地 PDF 与出版方生成的版本可能不同。这里静态读取图表环境、图注、\\Description 和图片的 alt 选项，不编译源码。在 acmart 2.22 的受控样本里，即使两段文字互相矛盾，两条缺少描述的特定警告都没有出现。请保留会务方要求的字段，另查出版校样。 ") + link("https://sigchi.org/resources/guides-for-authors/accessibility/", "SIGCHI ↗") + " · " + link("https://chi2027.acm.org/publication-ready-author-instructions/", "CHI 2027 ↗"))}
    ${section(t("How are the texts compared?", "文字是怎么配对的？"), t("Ignore order and compare the counts of nonempty Figure texts. A revised sentence appears as a removal and an addition. We normalize Unicode NFC and whitespace. For TeX we also unwrap common escapes such as \\%. Tables are listed separately. Similar, translated or moved content needs your judgment.", "忽略顺序，逐条比较非空 Figure 文字的次数。改写一句会显示一次减少和一次增加。比较时统一 Unicode NFC 和空白，TeX 另处理 \\% 等简单转义。表格单独列出。改写、翻译、移位和文字放错图等情况需要人工判断。"))}
    ${section(t("Where do the files go?", "文件去了哪里？"), t("File contents stay in memory in this tab while you review. No analytics or uploads. Only files you select are inspected, including selected .tex files when you choose a directory. Clear the check or close the tab to release it. Downloads and clipboard contents remain on your device. For sensitive work, save the tool first and open it offline in a current browser. Follow your document handling rules.", "文件留在本标签页的内存中，不上传，不做访问埋点。只检查所选文件，选目录时读取其中的 .tex。清空或关掉标签页即可释放检查内容。下载的文件和剪贴板内容会保留在设备上。处理敏感文件时，可先保存工具，再用新版浏览器离线打开，并遵守资料使用规定。"))}
    ${section(t("Limits", "处理范围"), t("Use recent desktop Chrome, Firefox or Safari with workers and gzip decompression. At most 20 original PDFs and one final PDF, 600 pages combined, 96 MiB, up to 3,000 Figure entries per side and 4 million text characters across PDFs. Use up to 400 UTF-8 TeX files totalling 6 MiB and 1,800 supported environments. Jobs stop after 90 seconds. Split very large inputs into self-contained parts. Encrypted PDFs may require an unlocked local copy.", "建议使用支持 Worker 和 gzip 解压的新版桌面 Chrome、Firefox 或 Safari。20 份原件和一份成稿合计 600 页、96 MiB 以内，每侧最多 3,000 条 Figure，文字合计最多 400 万字符。TeX 最多 400 份 UTF-8 文件、6 MiB、1,800 个支持的环境。90 秒后停止，可按独立章节分批。带密码的文件可能需要先在本地解锁。"))}
    <details><summary>${t("Code and licenses", "代码与许可")}</summary><pre>${notice}\n\n${license}</pre></details>
   </div>
 </section>
 </main>
 <footer class="wrap row"><span>${link(source, "tryu-ai / Still Attached?")} · Apache-2.0</span>${link(base + (zh ? "zh/" : ""), t("Check Markdown attachments ↗", "检查 Markdown 附件 ↗"))}</footer>
 <noscript>${t("Enable JavaScript for local inspection.", "检查需要启用 JavaScript。")}</noscript>`;
}
