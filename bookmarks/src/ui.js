// SPDX-License-Identifier: Apache-2.0
"use strict";
(() => {
  const $ = (id) => document.getElementById(id),
    en = document.documentElement.lang === "en";
  const t = (a, b) => (en ? b : a);
  const hide = (id, x = true) => ($(id).hidden = x);
  const set = (id, s) => ($(id).textContent = s);
  const fmt = (n) => n.toLocaleString("en-US");
  const clean = SHELL.replace(
    "%hash%",
    () =>
      document
        .querySelector('meta[http-equiv="Content-Security-Policy"]')
        .content.match(/sha256-([A-Za-z0-9+/]{43}=)/)[1],
  ).replace("%script%", () => document.currentScript.textContent);
  function download(name, text, type) {
    const a = document.createElement("a"),
      url = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
    a.download = name;
    a.href = url;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function el(tag, text, cls) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  let added = false;
  function illustration() {
    const ids = ["01", "02", "03", "04", "05", "06", "07", "08"];
    $("fromTiles").replaceChildren(
      ...ids.map((x) => el("i", x, ["03", "04"].includes(x) ? "missing" : "")),
    );
    $("toTiles").replaceChildren(
      ...["01", "02", "+", "+", "05", "06", "07", "08", ...(added ? ["03", "04"] : [])].map((x, i) =>
        el("i", x, x === "+" ? "extra" : i >= 8 ? "found" : ""),
      ),
    );
    $("repairDemo").setAttribute("aria-pressed", added);
    $("story").classList.toggle("done", added);
    set("stamp", added ? t("8 条都在", "All 8 found") : t("缺 2 条", "2 missing"));
    set("targetLabel", added ? t("补回以后", "With additions") : t("新浏览器", "New browser"));
    set("toCount", added ? "10" : "08");
    set("repairDemo", added ? t("重看原样", "Reset example") : t("试着补回两条", "Try adding the two"));
    set(
      "illustration",
      added
        ? t(
            "原来 8 条已找齐，两条新书签也保留了。",
            "All eight originals are covered. The two new links stay.",
          )
        : t(
            "03 和 04 不见了。两条新书签刚好填平总数。",
            "03 and 04 are gone. Two new links keep the count at eight.",
          ),
    );
  }
  $("repairDemo").onclick = () => {
    added = !added;
    illustration();
  };
  $("offline").onclick = () =>
    download(t("bring-the-rest-zh.html", "bring-the-rest.html"), clean, "text/html");
  $("demoA").onclick = () => download("trip.md", FIXTURE.a, "text/markdown");
  $("demoB").onclick = () => download("arrival.html", FIXTURE.b, "text/html");
  const names = {
    missing: t("缺项", "Missing"),
    extra: t("新列表多出", "Extra"),
    changed: t("细节变化", "Changed"),
    same: t("一致", "Unchanged"),
  };
  const reasons = {
    read: t("读取失败，请重新选择文件。", "Could not read this file. Choose it again."),
    large: t("超出文件大小、网址数或结构限制。", "A file size, entry or structure limit was exceeded."),
    folder: t("目录层级不完整，请重新导出。", "Unclear folder structure. Export the file again."),
    depth: t("目录超过 48 层。", "Folder tree exceeds 48 levels."),
    none: t("没有找到可用的网页书签。", "No supported web bookmarks found."),
    encoding: t("请使用 UTF-8 编码的文本或书签 HTML。", "Choose a UTF-8 list or bookmarks HTML file."),
    empty: t("文件是空的。", "Empty file."),
    output: t("选中的记录太多，请分批保存。", "Select fewer entries for each download."),
    select: t("请先勾选要保存的记录。", "Select at least one entry."),
    roundtrip: t("文件复核未通过，请逐条查看。", "Could not recheck this output. Review the entries."),
    bad: t(
      "无法处理文件，请确认浏览器允许本地脚本。",
      "Could not process the file. Check that scripts can run locally.",
    ),
  };
  const skipLabels = {
    private: t("地址含登录信息或不完整", "private or incomplete URL"),
    syntax: t("格式不支持", "unrecognized line"),
    scheme: t("非网页地址", "non-web address"),
    layout: t("附加结构", "other structure"),
    prose: t("其他文字", "other text"),
  };
  const defaults = [$("infoA").textContent, $("infoB").textContent];
  const files = { A: null, B: null };
  let worker,
    sourceURL,
    one = false,
    demo = true,
    counts,
    sizes,
    tab = "missing",
    page = 0,
    selected = 0,
    partial = false,
    writing = false,
    focusReport = false;
  function terminate() {
    if (worker) worker.terminate();
    if (sourceURL) URL.revokeObjectURL(sourceURL);
    worker = null;
    sourceURL = null;
  }
  function start() {
    terminate();
    writing = false;
    counts = null;
    set("loading", "");
    set("downloadStatus", "");
    set("skipcounts", "");
    set("lines", "");
    $("okPartial").checked = false;
    $("cards").replaceChildren();
    $("counts").replaceChildren();
    hide("fail");
    hide("report");
    hide("waiting", demo);
    for (const [index, side] of ["A", "B"].entries()) {
      const file = files[side];
      $("side" + side).classList.toggle("chosen", Boolean(file));
      const amount = file ? fmt(Math.ceil(file.size / 1024)) + " KiB" : "";
      set("info" + side, file ? t("文件已选 · ", "File chosen · ") + amount : defaults[index]);
      set("get" + side, file ? t("更换", "Replace") : t("选择文件", "Choose file"));
    }
    hide("clear", !files.A && !files.B);
    const loadOne = one && !demo;
    if (!demo && (!files.A || (!one && !files.B))) {
      set(
        "loading",
        !files.A
          ? t("请选择原列表 A。", "Choose the original list A.")
          : t("请再选择目标文件 B。", "Choose the destination export B."),
      );
      return;
    }
    const source = demo ? FIXTURE.a : files.A;
    const dest = demo ? FIXTURE.b : loadOne ? null : files.B;
    set("loading", t("正在本机读取…", "Reading locally…"));
    try {
      sourceURL = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" }));
      const current = new Worker(sourceURL);
      worker = current;
      current.onmessage = (event) => {
        if (worker === current) onData(event.data);
      };
      current.onerror = () => {
        if (worker === current) onData({ action: "error", kind: "bad" });
      };
      async function prepare() {
        let side = "A";
        async function bytes(file) {
          if (file === null || typeof file === "string") return file;
          if (file.size > 32 * 1024 * 1024) throw { kind: "large" };
          return file.arrayBuffer();
        }
        try {
          const a = await bytes(source);
          if (worker !== current) return;
          side = "B";
          const b = await bytes(dest);
          if (worker === current)
            current.postMessage(
              { action: "open", a, b },
              [a, b].filter((v) => v instanceof ArrayBuffer),
            );
        } catch (error) {
          if (worker === current) onData({ action: "error", side, kind: error.kind || "read" });
        }
      }
      prepare();
    } catch {
      onData({ action: "error", kind: "bad" });
    }
  }
  function showFileMode(single) {
    one = single;
    $("single").setAttribute("aria-pressed", one);
    $("both").setAttribute("aria-pressed", !one);
    hide("sideB", one);
    $("inputs").classList.toggle("single", one);
    set(
      "hint",
      one
        ? t(
            "选择 Markdown、每行一条的网址列表，或书签 HTML。确认预览后，可另存选中的网页书签。",
            "Choose Markdown, a list of web addresses or bookmarks HTML. Review and save selected links.",
          )
        : t(
            "先导出原列表，再从目标浏览器导出一份书签 HTML。选好后会在本页自动核对。",
            "Export the original list, then export bookmarks HTML from the destination browser. Choose both to compare locally.",
          ),
    );
  }
  function switchMode(single, stay = false) {
    showFileMode(single);
    if (!stay) files.B = null;
    demo = false;
    focusReport = false;
    start();
  }
  $("single").onclick = () => {
    if (!one) switchMode(true);
  };
  $("both").onclick = () => {
    if (one) switchMode(false);
  };
  $("convert").onclick = () => switchMode(true);
  $("start").onclick = () => switchMode(false, true);
  function reset(focus) {
    files.A = files.B = null;
    showFileMode(false);
    demo = true;
    focusReport = focus;
    start();
  }
  $("clear").onclick = () => reset(false);
  $("reset").onclick = () => reset(true);
  $("demo").onclick = (e) => {
    e.preventDefault();
    reset(true);
  };
  function choose(side, file) {
    if (!file) return;
    demo = false;
    files[side] = file;
    focusReport = false;
    start();
  }
  for (const side of ["A", "B"]) {
    const input = $(side.toLowerCase()),
      box = $("side" + side);
    $("get" + side).onclick = () => input.click();
    input.onchange = () => {
      const f = input.files[0];
      input.value = "";
      choose(side, f);
    };
    box.ondragover = (e) => {
      e.preventDefault();
      box.classList.add("drag");
    };
    box.ondragleave = () => box.classList.remove("drag");
    box.ondrop = (e) => {
      e.preventDefault();
      box.classList.remove("drag");
      if (e.dataTransfer.files.length === 1) choose(side, e.dataTransfer.files[0]);
      else {
        set("fail", t("一次只放一份文件。", "Drop one file at a time."));
        hide("fail", false);
      }
    };
  }
  function choices() {
    const blocked = partial && !$("okPartial").checked;
    $("save").disabled = !selected || blocked || writing;
    set(
      "save",
      one
        ? t("下载书签 HTML", "Save bookmarks HTML")
        : demo
          ? t(
              "下载 " + fmt(selected) + " 条示例",
              "Save " + fmt(selected) + " sample" + (selected === 1 ? "" : "s"),
            )
          : t("下载选中缺项", "Save selected gaps"),
    );
    set(
      "saveTitle",
      t(
        "已选 " + fmt(selected) + " / " + fmt(sizes.missing) + " 条",
        fmt(selected) + " of " + fmt(sizes.missing) + " selected",
      ),
    );
    const text = one
      ? t("会保留识别到的标题和文件夹结构。", "Keeps the recognized titles and folders.")
      : t(
          "如果全部追加且没有合并，目标列表将从 " +
            fmt(counts.arrival) +
            " 条变为 " +
            fmt(counts.arrival + selected) +
            " 条。",
          "If all additions are kept, the destination grows from " +
            fmt(counts.arrival) +
            " to " +
            fmt(counts.arrival + selected) +
            ".",
        );
    set(
      "saving",
      blocked ? t("请先复核上方未计入的行。", "Review the skipped lines above first.") : text,
    );
  }
  function metrics(items) {
    $("counts").replaceChildren(
      ...items.map(([label, n, cls]) => {
        const c = el("div", undefined, cls);
        c.append(el("span", label), el("b", fmt(n)));
        return c;
      }),
    );
  }
  function header() {
    const c = counts;
    set(
      "kind",
      demo
        ? t("示例 · 旅行书签", "Example · Travel bookmarks")
        : one
          ? t("本地文件 · 预览", "Local list · Preview")
          : t("本地文件 · A 对 B", "Local files · A vs B"),
    );
    set(
      "result",
      one
        ? t("可转成书签的条目", "Links ready to convert")
        : c.missing
          ? t(
              "还缺 " + fmt(c.missing) + " 条",
              "Missing " + fmt(c.missing) + (c.missing === 1 ? " bookmark" : " bookmarks"),
            )
          : partial
            ? t("已识别的地址均有对应项", "All recognized links matched")
            : t("原列表的地址和份数都找到了", "Every original occurrence is covered"),
    );
    metrics(
      one
        ? [
            [t("可导出", "Recognized"), c.source],
            [t("跳过", "Skipped"), c.omittedSource],
          ]
        : [
            [t("A 原列表", "A · Original"), c.source],
            [t("B 到达", "B · Arrival"), c.arrival],
            [t("配上", "Matched"), c.covered],
            [t("缺项", "Missing"), c.missing, c.missing ? "loss" : ""],
            [t("多出", "Extra"), c.extra],
          ],
    );
    hide("filters", one);
    hide("savePanel", sizes.missing === 0);
    for (const el of document.querySelectorAll("[data-tab]")) {
      const k = el.dataset.tab;
      el.textContent = names[k] + " " + fmt(sizes[k]);
      el.disabled = !sizes[k];
    }
    set(
      "explain",
      one
        ? t(
            "下载后，使用目标浏览器的导入书签功能。建议先把现有书签另存一份。",
            "Save the current bookmarks first. Then import the new HTML file in the destination browser.",
          )
        : t(
            "按地址逐份配对。" +
              fmt(c.absent) +
              " 条的地址没找到，" +
              fmt(c.fewer) +
              " 条的地址仍在但份数少了。",
            "One match per copy. " +
              fmt(c.absent) +
              " missing with no matching address, " +
              fmt(c.fewer) +
              " missing where another copy remains.",
          ),
    );
  }
  function showOmitted(records) {
    partial = records.length > 0;
    hide("partial", !partial);
    if (!partial) return;
    const describes = records.map(
      (r) =>
        r.side +
        " · " +
        Object.entries(r.skipped)
          .filter(([, count]) => count)
          .map(([code, count]) => skipLabels[code] + " " + fmt(count))
          .join(" / "),
    );
    set("skipcounts", describes.join(" • "));
    set(
      "lines",
      t("行号举例　", "Example line numbers · ") +
        records.map((r) => r.side + " " + r.samples.map((x) => fmt(x.line)).join(" / ")).join(" • "),
    );
  }

  function showEntries(view, pageNumber = 0, action = "list", want = false) {
    tab = view;
    page = Math.min(Math.max(0, pageNumber), Math.max(0, Math.ceil(sizes[view] / 12) - 1));
    hide("selection", view !== "missing");
    for (const n of document.querySelectorAll("[data-tab]"))
      n.setAttribute("aria-pressed", view === n.dataset.tab);
    worker.postMessage({ action, want, tab, page });
  }
  function card(row) {
    const { x, y, where, what, raw, chosen, index, fewer } = row;
    const key = x || y;
    const c = el("div", undefined, "entry");
    if (tab === "missing") {
      const select = el("input");
      select.type = "checkbox";
      select.checked = chosen;
      select.setAttribute(
        "aria-label",
        t("选择第 " + key.line + " 行 ", "Choose line " + key.line + " ") + key.title,
      );
      select.onchange = () => worker.postMessage({ action: "one", index, want: select.checked });
      c.append(select);
    }
    const main = el("div", undefined, "content"),
      headline = el("div", undefined, "name");
    headline.append(el("b", key.title));
    let badges = [];
    if (one) badges.push(t("可转换", "Ready"));
    else if (tab === "missing")
      badges.push(fewer ? t("少一份", "One copy short") : t("没找到地址", "Address missing"));
    else if (tab === "extra") badges.push(t("新列表多出", "Extra in B"));
    else if (tab === "changed") {
      if (where) badges.push(t("目录变化", "Folder"));
      if (what) badges.push(t("改名", "Title"));
      if (raw) badges.push(t("写法变化", "Spelling"));
    } else badges.push(t("一致", "Same"));
    for (const badge of badges) headline.append(el("span", badge, "badge " + (one ? "same" : tab)));
    main.append(headline);
    const path = (x) => (x.folders.length ? x.folders.join("  /  ") : t("根目录", "Root"));
    main.append(
      el("p", (x ? "A" : "B") + " · " + fmt(key.line) + "　" + path(key) + "　·　" + key.host, "sub"),
    );
    if (x && y && (where || what))
      main.append(
        el("p", "B · " + fmt(y.line) + "　" + (what ? y.title + "　·　" : "") + path(y), "sub"),
      );
    const detail = el("details");
    detail.append(el("summary", t("查看完整地址", "Show full address")));
    if (x) detail.append(el("p", "A　" + x.raw, "literal"));
    if (y) detail.append(el("p", "B　" + y.raw, "literal"));
    main.append(detail);
    c.append(main);
    return c;
  }
  function onData(m) {
    if (m.action === "error") {
      const msg =
        (m.side ? m.side + " · " : "") +
        (m.line ? t("第 " + m.line + " 行。", "Line " + m.line + ". ") : "") +
        (reasons[m.kind] || reasons.bad);
      if (m.writing) {
        writing = false;
        choices();
        set("downloadStatus", msg);
      } else {
        set("fail", msg);
        hide("fail", false);
        hide("report");
        set("loading", "");
        terminate();
      }
      return;
    }
    if (m.action === "file") {
      writing = false;
      choices();
      download(
        one ? "bookmarks.html" : demo ? "sample-missing.html" : "missing-bookmarks.html",
        m.text,
        "text/html",
      );
      set(
        "downloadStatus",
        t(
          "已生成含 " + fmt(m.count) + " 条书签的文件。",
          "Prepared " + fmt(m.count) + " entries for download.",
        ),
      );
      return;
    }
    if (m.action === "summary") {
      selected = m.selected;
      counts = m.counts;
      sizes = m.sizes;
      showOmitted(m.partial);
      header();
      choices();
      showEntries(Object.keys(names).find((k) => sizes[k]));
    } else if (m.action === "list") {
      if (m.page !== page || m.tab !== tab) return;
      selected = m.selected;
      const n = sizes[tab],
        begin = 12 * page + 1,
        end = Math.min(12 * (page + 1), n);
      set("listcap", fmt(begin) + "–" + fmt(end) + " / " + fmt(n));
      $("cards").replaceChildren(...m.rows.map(card));
      $("prev").disabled = !page;
      $("next").disabled = end === n;
      hide("pages", n <= 12);
      set("page", fmt(page + 1) + " / " + fmt(Math.ceil(n / 12)));
      choices();
      set("loading", "");
      hide("report", false);
      if (focusReport) {
        focusReport = false;
        $("report").focus();
        $("report").scrollIntoView();
      }
    } else if (m.action === "choice") {
      selected = m.selected;
      choices();
    }
  }
  for (const n of document.querySelectorAll("[data-tab]")) n.onclick = () => showEntries(n.dataset.tab);
  for (const [id, want] of [
    ["selectAll", true],
    ["selectNone", false],
  ])
    $(id).onclick = () => showEntries(tab, page, "all", want);
  $("prev").onclick = () => {
    showEntries(tab, page - 1);
    $("cards").scrollIntoView();
  };
  $("next").onclick = () => {
    showEntries(tab, page + 1);
    $("cards").scrollIntoView();
  };
  $("okPartial").onchange = choices;
  $("save").onclick = () => {
    if (!selected || writing || (partial && !$("okPartial").checked)) return;
    writing = true;
    choices();
    set("downloadStatus", t("正在回读核对…", "Rechecking output…"));
    worker.postMessage({ action: "save" });
  };
  $("numbers").onclick = () =>
    download(
      demo ? "example-counts.json" : "bookmark-counts.json",
      JSON.stringify({ example: demo ? 1 : 0, ...counts }, null, 2) + "\n",
      "application/json",
    );
  illustration();
  reset(false);
})();
