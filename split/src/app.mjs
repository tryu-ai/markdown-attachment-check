import { inventory, displayLabel } from "./compare.mjs";
import { checkFiles, failure } from "./inspect.mjs";

const { examples, archives, code, titles } = PAYLOAD;
const $ = (k) => document.getElementById(k);
const set = (k, t) => {
  $(k).textContent = t;
};
function element(tag, text = "", cls = "") {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
let zh = document.documentElement.lang === "zh-Hans";
const t = (en, cn) => (zh ? cn : en);
const decode = (x) => Uint8Array.from(atob(x), (y) => y.charCodeAt(0));
function save(file, data, mime) {
  const href = URL.createObjectURL(new Blob([data], { type: mime })),
    a = element("a");
  a.href = href;
  a.download = file;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}
let choice = "copy",
  picked = [],
  base = null,
  running = null,
  last = null,
  problem = "",
  demoMode = "";
function experiment() {
  document
    .querySelectorAll("[data-choice]")
    .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.choice === choice)));
  const copy = choice === "copy",
    drop = choice === "drop";
  set("routeLabel", copy ? "PDF.js 6.5.438 · extractPages" : "qpdf 12.4.3 · --empty");
  set(
    "judgment",
    copy
      ? t("Both notes go to both parcels", "两份文件各带两份说明")
      : drop
        ? t("Neither note makes it", "两份说明都没跟过来")
        : t("One note per parcel", "一张发货单，一份说明"),
  );
  set(
    "reason",
    copy
      ? t(
          "The notes belong to the whole PDF. Each extracted page carries both, even though only one is named on the slip.",
          "两份说明都挂在整份文档上。单据正文只写了自己的文件名，拆出来却连另一份也带走了。",
        )
      : drop
        ? t(
            "Same source. Copy the pages into new, empty documents and both document-level attachments stay behind.",
            "用同一个原件，把两页分别放进空白文档。原本挂在整份文件上的说明都没有跟过来。",
          )
        : t(
            "Change the source. Pin each note to the page it belongs to, then repeat the second method. Each page now takes its own file.",
            "这次改变原件，把两份说明各自挂在对应页面上。重复第二种拆法，附件就各归各位了。",
          ),
  );
  set(
    "routeHint",
    copy || drop
      ? t(
          "Source: two document attachments. Each output has one page.",
          "原件有两份文档级附件。各输出只有一页。",
        )
      : t("Source: one file attachment annotation per page.", "原件的每一页各有一处文件附件批注。"),
  );
  for (let j = 1; j <= 2; j++) {
    const list = $("bag" + j);
    list.replaceChildren();
    if (drop) list.append(element("li", t("No attachment listed", "没有列出附件"), "none"));
    else
      for (const i of copy ? [1, 2] : [j]) {
        const row = element("li", "", "" + (i === j ? "ok" : "bad"));
        const name = element("b");
        name.append(
          $("clip").content.cloneNode(true),
          document.createTextNode(i === 1 ? "fern.txt" : "poppy.txt"),
        );
        row.append(name, element("span", i === j ? t("This slip", "本单") : t("Other slip", "另一单")));
        list.append(row);
      }
  }
}
function showLanguage() {
  document.documentElement.lang = zh ? "zh-Hans" : "en";
  document.title = t(titles.en, titles.zh);
  set("lang", t("中文", "English"));
  document.querySelectorAll("[data-en]").forEach((e) => (e.textContent = t(e.dataset.en, e.dataset.zh)));
  $("paperTool").href = "https://tryu-ai.github.io/markdown-attachment-check/paper/" + t("", "zh/");
  experiment();
  labels();
  if (problem) warn(problem);
  if (last) render();
  if (running) progress(running);
}
function message(k) {
  const info = {
    choose: t("Choose at least one outgoing PDF.", "请至少选择一份准备发出的 PDF。"),
    files: t("Select at most 60 PDFs, including the original.", "含原件最多 60 份文件。"),
    size: t("Use files up to 25 MiB each and 96 MiB in total.", "单份最多 25 MiB，合计最多 96 MiB。"),
    transfer: t("Could not read this file.", "无法读取文件。"),
    modern: t(
      "Try a current browser with local workers, secure hashing and gzip support.",
      "请用支持后台线程、安全哈希和 gzip 的新版浏览器。",
    ),
    limit: t(
      "Reached a reading limit. Some references may be missing.",
      "到达读取上限，可能有未读到的引用。",
    ),
    timeout: t(
      "Reading stopped after 45 seconds without progress. Try a smaller batch.",
      "45 秒没有进展，已停止。请减少文件数量后重试。",
    ),
    locked: t("Password required or encrypted.", "文件加密或需要密码。"),
    pdf: t("PDF reading failed or stopped early.", "无法完整读取这份 PDF。"),
    content: t(
      "An attachment is listed but its bytes could not be read.",
      "列出了附件，但未能读出内容。",
    ),
    empty: t("A zero-byte reference was excluded from matching.", "有零字节附件，未参与匹配。"),
    catalog: t("The document attachment list could not be read.", "文档附件目录未能读出。"),
    page: t("Could not check all pages.", "部分页面无法核对。"),
    worker: t(
      "The local reader stopped. Try fewer or smaller files in a current browser.",
      "本机读取线程已停止，请用新版浏览器并减少文件数量或大小。",
    ),
  };
  return info[k] || info.pdf;
}
function warn(code) {
  problem = code;
  $("error").hidden = !code;
  set("error", code ? message(code) : "");
}
const names = () => $("showNames").checked;
const keyText = (k) => (k === 0 ? t("Original", "原件") : t("PDF ", "文件 ") + k);
const byteText = (n) => (n === null ? "—" : n.toLocaleString(t("en-US", "zh-CN")) + " B");
const tag = (k) => "C" + k;
const tags = (a) => a.map(tag).join(t(", ", "、"));
function labels() {
  $("removeSource").hidden = !base;
  set(
    "outLabel",
    picked.length
      ? t(picked.length + " outgoing PDFs", "已选 " + picked.length + " 份待发文件")
      : t("Choose one or several", "可以多选"),
  );
  set(
    "refLabel",
    base ? (names() ? displayLabel(base.name) : t("Selected", "已选择")) : t("One file", "一份原件"),
  );
  $("selection").hidden = !picked.length;
  const list = $("fileList");
  list.replaceChildren();
  for (const f of picked)
    list.append(element("li", (names() ? displayLabel(f.name) + " · " : "") + byteText(f.size)));
}
function render() {
  const { report, scans, files, example } = last;
  const { summary: s, source, items } = report;
  const aliases = new Map();
  report.files.forEach((f, i) =>
    f.refs.forEach((r, j) => {
      if (r.alias) aliases.set(r.alias, displayLabel(scans[i].refs[j].name));
    }),
  );
  const readableNames = !!example || names();
  const referenceLabel = (a) =>
    readableNames && aliases.get(a) ? aliases.get(a) : t("Name ", "名称 ") + a;
  const short = (k) => {
    if (!readableNames) return keyText(k);
    const pos = source ? k : k - 1;
    return keyText(k) + " · " + displayLabel(files[pos].name);
  };
  $("report").hidden = false;
  set(
    "reportName",
    example
      ? t("Example " + example + " · attachment report", "样例 " + example + " · 附件去向")
      : t("Your attachment report", "这批文件的附件去向"),
  );
  set(
    "screenNote",
    example
      ? t(
          "These are the three sample PDFs. Your own files are not part of this check.",
          "当前显示三份自制样例的文件名，只核对这组样例。",
        )
      : names()
        ? t(
            "Names are visible on this device. Hide them before sharing the screen.",
            "正在本机显示文件名，分享屏幕前请隐藏。",
          )
        : t(
            "Names hidden. IDs follow the order of the selected files. C numbers apply only to this check.",
            "文件名已隐藏。文件编号按选择顺序排列，C 编号只适用本次核对。",
          ),
  );
  const stat = $("stats"),
    obs = $("observations"),
    map = $("map"),
    table = $("inventory");
  for (const part of [stat, obs, map, table]) part.replaceChildren();
  const figures = [
    [s.outputs, t("Outgoing PDFs", "待发文件")],
    [s.withReferences, t("With references", "列出附件的文件")],
    [s.unique, t("Distinct contents", "不同的非空内容")],
    [s.repeated.length, t("In multiple PDFs", "出现在多份文件")],
  ];
  for (const [n, txt] of figures) {
    const e = element("div");
    e.append(element("strong", String(n)), element("span", txt));
    stat.append(e);
  }
  const note = (text, attention = false) => obs.append(element("li", text, attention ? "warn" : ""));
  if (s.partial.length)
    note(
      t(
        "Incomplete. Check these PDFs before interpreting the results. ",
        "部分核对未完成，请先检查这些文件。",
      ) + s.partial.map(keyText).join(t(", ", "、")),
      true,
    );
  if (s.repeated.length)
    note(
      t(
        "The same file content appears in several outputs. Confirm each recipient should receive it. ",
        "相同附件内容出现在多个输出里。请核对这些内容是否应发给每位收件人。",
      ) + tags(s.repeated),
      true,
    );
  if (source && s.absent.length)
    note(
      t(
        "Seen in the original, missing from the readable output lists. ",
        "原件中有，在可读的输出列表中未找到。",
      ) + tags(s.absent),
      true,
    );
  if (source && s.added.length)
    note(
      t(
        "Seen in outputs, missing from the readable original list. ",
        "输出里有，在可读的原件列表中未找到。",
      ) + tags(s.added),
      true,
    );
  for (const record of s.sameName)
    note(
      t("One name, different contents. ", "同名文件，内容不同。") +
        referenceLabel(record.alias) +
        " → " +
        tags(record.ids),
      true,
    );
  if (s.multipleNames.length)
    note(
      t("Identical bytes under different attachment names. ", "内容相同，附件名不同。") +
        tags(s.multipleNames),
    );
  if (!obs.children.length) {
    if (!s.references)
      note(
        t(
          "No attachment references found in the two lists checked.",
          "检查的两类列表中，未发现附件引用。",
        ),
      );
    else if (source)
      note(
        t(
          "Each readable original content was found in an output. Check who should get each file.",
          "每份可读的原件内容都在输出中找到。请继续核对具体收件人。",
        ),
      );
    else if (s.outputs === 1)
      note(
        t(
          "Review the references below. Add more PDFs to check for repeated content.",
          "以下是这份文件的附件引用。添加其他输出可检查是否重复。",
        ),
      );
    else
      note(
        t(
          "No identical nonempty attachments were found across outputs.",
          "不同输出之间没有找到内容完全一致的非空附件。",
        ),
      );
  }
  if (!source)
    note(
      t(
        "Without the original, the reader cannot check for missing files.",
        "没有提供原件，无法判断有哪些附件没跟过来。",
      ),
    );
  const badge = (label, cls = "") => element("span", label, "badge " + cls);
  const record = (part, heading, sub) => {
    const row = element("div", "", "record"),
      title = element("div"),
      body = element("div");
    title.append(element("h5", heading));
    if (sub) title.append(element("span", sub, "fine"));
    row.append(title, body);
    part.append(row);
    return body;
  };
  if (!items.length)
    map.append(
      element(
        "p",
        t("No readable nonempty attachment contents to compare.", "没有可用于比较的非空附件内容。"),
        "fine",
      ),
    );
  for (const group of items) {
    const body = record(
      map,
      tag(group.id) + " · " + byteText(group.bytes),
      group.names.map(referenceLabel).join(" / "),
    );
    const line = element("div", "", "badges");
    if (group.source) line.append(badge(t("Original", "原件"), "plain"));
    for (const f of group.files) line.append(badge(short(f), group.files.length > 1 ? "attention" : ""));
    if (group.files.length === 0)
      line.append(badge(t("No match in outputs", "未匹配到输出"), "attention"));
    body.append(line);
  }
  for (const f of report.files) {
    const title = f.pages === null ? "" : t("Pages checked ", "已查页数 ") + f.checked + " / " + f.pages;
    const body = record(table, short(f.key), title);
    if (!f.refs.length)
      body.append(
        element(
          "span",
          f.issues.length
            ? t("No readable list", "未取得完整列表")
            : t("No references found", "未发现附件引用"),
          "fine",
        ),
      );
    for (const r of f.refs) {
      const line = element("div", "", "line");
      line.append(badge(r.id ? tag(r.id) : t("Unmatched", "未匹配"), !r.id ? "attention" : ""));
      line.append(
        document.createTextNode(
          "  " +
            (r.page
              ? t("Pin on page " + r.page, "第 " + r.page + " 页批注")
              : t("Document list", "文档目录")) +
            " · " +
            (r.alias ? referenceLabel(r.alias) : t("Unnamed", "无名称")) +
            " · " +
            byteText(r.bytes),
        ),
      );
      body.append(line);
    }
    for (const item of f.issues) body.append(element("span", message(item), "line warn"));
  }
}
function progress(job) {
  const k = job.index;
  set(
    "live",
    t("Reading ", "正在读取 ") +
      (k + 1) +
      " / " +
      job.files.length +
      (job.detail ? " · " + job.detail : ""),
  );
  $("progress").value = k / job.files.length;
}
function cancel() {
  const job = running;
  running = null;
  if (job) {
    clearTimeout(job.timer);
    job.worker?.terminate();
    if (job.url) URL.revokeObjectURL(job.url);
  }
  $("busy").hidden = true;
  for (const id of ["run", "checkSample"]) $(id).disabled = false;
}
function forget() {
  cancel();
  last = null;
  $("report").hidden = true;
  for (const id of ["reportName", "screenNote", "stats", "observations", "map", "inventory"])
    $(id).replaceChildren();
  warn("");
}
function clear() {
  forget();
  picked = [];
  base = null;
  demoMode = "";
  $("showNames").checked = false;
  for (const id of ["outFiles", "source"]) $(id).value = "";
  $("selection").open = false;
  labels();
}
async function reader(files, source, example) {
  forget();
  if (files.length <= +source) {
    warn("choose");
    return;
  }
  const codeError = checkFiles(files.map((f) => f.size));
  if (codeError) {
    warn(codeError);
    return;
  }
  if (!(globalThis.Worker && globalThis.DecompressionStream && globalThis.crypto?.subtle)) {
    warn("modern");
    return;
  }
  const job = { index: 0, files, source, example, scans: [], timer: null, detail: "" };
  running = job;
  $("busy").hidden = false;
  for (const id of ["run", "checkSample"]) $(id).disabled = true;
  progress(job);
  function fail(k) {
    if (job !== running) return;
    cancel();
    warn(k);
    $("error").focus();
  }
  function watch() {
    clearTimeout(job.timer);
    job.timer = setTimeout(() => fail("timeout"), 45000);
  }
  function done(info) {
    if (job !== running) return;
    job.scans.push(info);
    job.index++;
    job.detail = "";
    if (job.index < files.length) {
      next();
      return;
    }
    cancel();
    last = { report: inventory(job.scans, source), scans: job.scans, files, example };
    render();
    $("reportName").focus({ preventScroll: true });
    $("report").scrollIntoView({ block: "start" });
  }
  async function next() {
    watch();
    progress(job);
    let bytes;
    try {
      bytes = await files[job.index].arrayBuffer();
    } catch {
      done(failure("transfer"));
      return;
    }
    if (job !== running) return;
    job.worker.postMessage({ command: "scan", i: job.index, bytes }, [bytes]);
  }
  watch();
  try {
    const stream = new Blob([decode(code)]).stream().pipeThrough(new DecompressionStream("gzip"));
    const script = await new Response(stream).blob();
    if (job !== running) return;
    job.url = URL.createObjectURL(new Blob([script], { type: "text/javascript" }));
    job.worker = new Worker(job.url);
    job.worker.onerror = (e) => {
      e.preventDefault();
      fail("worker");
    };
    job.worker.onmessageerror = () => fail("worker");
    job.worker.onmessage = ({ data }) => {
      if (job !== running || !data || data.i !== job.index) return;
      if (data.type === "progress") {
        watch();
        job.detail = t("Page ", "页 ") + data.p + " / " + data.n;
        progress(job);
      } else if (data.type === "scan" && data.version === "6.5.438") done(data.value);
      else fail("worker");
    };
    next();
  } catch {
    fail("modern");
  }
}
function sample() {
  const files = examples[choice].map(
    ([name, b64]) => new File([decode(b64)], name, { type: "application/pdf" }),
  );
  demoMode = choice === "copy" ? "01" : choice === "drop" ? "02" : "03";
  reader(files, true, demoMode);
}
function select(items) {
  forget();
  picked = Array.from(items);
  $("outFiles").value = "";
  labels();
}
$("outFiles").onchange = (e) => select(e.target.files);
$("source").onchange = (e) => {
  forget();
  base = e.target.files[0] || null;
  e.target.value = "";
  labels();
};
const drop = $("drop");
for (const ev of ["dragover", "dragenter"])
  drop.addEventListener(ev, (e) => {
    e.preventDefault();
    drop.classList.add("over");
  });
drop.addEventListener("dragleave", () => drop.classList.remove("over"));
drop.addEventListener("drop", (e) => {
  e.preventDefault();
  drop.classList.remove("over");
  select(e.dataTransfer.files);
});
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => e.preventDefault());
$("run").onclick = () => reader(base ? [base, ...picked] : picked.slice(), !!base, "");
$("checkSample").onclick = sample;
$("stop").onclick = cancel;
$("clear").onclick = clear;
$("removeSource").onclick = () => {
  forget();
  base = null;
  labels();
};
$("showNames").onchange = () => {
  labels();
  if (last) render();
};
$("saveSample").onclick = () =>
  save("slips-" + choice + ".zip", decode(archives[choice]), "application/zip");
$("saveResult").onclick = () => {
  if (last)
    save("attachment-report.json", JSON.stringify(last.report, null, 2) + "\n", "application/json");
};
document.querySelectorAll("[data-choice]").forEach(
  (b) =>
    (b.onclick = () => {
      if (running?.example || last?.example) forget();
      choice = b.dataset.choice;
      experiment();
    }),
);
$("lang").onclick = () => {
  zh = !zh;
  showLanguage();
};
$("offline").hidden = location.protocol === "file:";
window.addEventListener("pagehide", clear);
$("showNames").checked = false;
showLanguage();
