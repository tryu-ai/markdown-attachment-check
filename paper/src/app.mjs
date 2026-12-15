import { node, render, saveAs } from "./report.mjs";
import { MAX_CHARS, MAX_FILES } from "./tex.mjs";

const zh = document.documentElement.lang.startsWith("zh");
const t = (en, cn) => (zh ? cn : en);
const $ = (id) => document.getElementById(id);
const show = (id, value) => {
  $(id).hidden = !value;
};
const set = (id, value) => {
  $(id).textContent = value;
};
const decode = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
// Capture the clean shell synchronously, before accepting any input.
const clean = "<!doctype html>\n" + document.documentElement.outerHTML;
const { docs, examples, archive, cards, code } = PAYLOAD;
const errors = {
  start: t(
    "Choose a final PDF, select TeX files or paste a source fragment.",
    "请选择一份成稿 PDF、选择 .tex 文件或粘贴源稿。",
  ),
  final: t(
    "Choose a single final PDF to compare with the original files.",
    "请选一份成稿 PDF 来和原件对比。",
  ),
  file: t("Choose a readable .pdf file for each document.", "请选择扩展名为 .pdf 的文件。"),
  noTex: t(
    "No .tex files found in this selection. Hidden folders are skipped.",
    "没有可读的 .tex 文件，默认跳过隐藏目录。",
  ),
  mix: t(
    "Use either the selected files or pasted source. Clear one to continue.",
    "已选文件并粘贴源码，请保留其中一种输入。",
  ),
  large: t(
    "This exceeds a size, document or complexity limit. Try a smaller self-contained part.",
    "超过大小、数量或复杂度限制。请单独选择较小且完整的一部分。",
  ),
  duplicate: t(
    "Two source paths coincide or the path cannot be resolved. Select the project folder instead.",
    "源文件重名或路径不可识别，请改选整个项目文件夹。",
  ),
  encoding: t(
    "Only UTF-8 TeX text is supported. Check the source files.",
    "只支持 UTF-8 文本，请核对源稿编码。",
  ),
  password: t(
    "This PDF needs a password. Use a local unlocked copy if permitted.",
    "该 PDF 需要密码。若有权限，请使用本地已解锁的副本。",
  ),
  pdfRead: t(
    "Could not parse the PDF. Try the original file in a current browser.",
    "无法解析这份 PDF，请用新版浏览器和原始文件再试。",
  ),
  transfer: t(
    "File could not be read. Reselect the files after any changes.",
    "读取失败。如果文件有变动，请重新选择。",
  ),
  texRead: t(
    "Could not read the source. Check the encoding and split the project.",
    "源稿读取失败，请检查编码或拆分项目。",
  ),
  modern: t(
    "This check needs browser workers and gzip decompression. Try a current desktop browser.",
    "需要浏览器支持 Worker 和 gzip 解压，请使用新版桌面浏览器。",
  ),
  timeout: t("Stopped after 90 seconds. Try a smaller input.", "90 秒后已停止。请改用较小的文件。"),
  unexpected: t(
    "The local reader stopped. Try one smaller input in a current desktop browser.",
    "本地读取中止，请用新版桌面浏览器先试一个小文件。",
  ),
};
function describe(demo) {
  const common = t("Compare the file’s figure text with the draft.", "可展开对照源稿与实际文件。");
  const hints = {
    clash: t(
      "The source says 40 m. The exported text still says 14 m.",
      "源稿的长描述写着 40 米，导出的文字却说弧形桥面长 14 米。",
    ),
    legacy: t(
      "There’s a description in the draft. The PDF carries just the file name.",
      "源稿有长描述，PDF 里却只读到图片文件名。",
    ),
    both: t(
      "The image alt and long description agree. Check the picture too.",
      "alt 与长描述都写了平桥面、间距 40 米。仍需对照图片。",
    ),
    alt: t(
      "The exported text matches the drawing. The draft has no \\Description.",
      "导出文字与示意图相符，源稿没有 \\Description 命令。",
    ),
  };
  return hints[demo] || common;
}
let variant = "clash",
  current = null,
  refs = [],
  sources = [],
  running = null;
const downloadPDF = (name) => saveAs("figure-" + name + ".pdf", decode(docs[name]), "application/pdf");
function sample(name) {
  variant = name;
  for (const btn of document.querySelectorAll("[data-choice]"))
    btn.setAttribute("aria-pressed", String(btn.dataset.choice === name));
  set("stored", examples[name].alt);
  set("hint", describe(name));
}
const native = (data, name, type) => new File([data], name, { type });
const built = (name) => native(decode(docs[name]), name + ".pdf", "application/pdf");
const pair = () => [built("arch"), built("steps")];
function resultOff() {
  show("results", false);
  for (const name of ["summary", "review"]) $(name).replaceChildren();
  set("problem", "");
  set("status", "");
}
function end(job) {
  if (!job) return;
  clearTimeout(job.timer);
  if (job.worker) job.worker.terminate();
  if (job.url) URL.revokeObjectURL(job.url);
  if (running === job) running = null;
  $("run").disabled = false;
  show("cancel", false);
  $("check").removeAttribute("aria-busy");
}
function fail(code, where = "") {
  end(running);
  resultOff();
  set("problem", where + (errors[code] || errors.unexpected));
}
const path = (file) => file.webkitRelativePath?.split("/").slice(1).join("/") || file.name;
function sync() {
  end(running);
  resultOff();
  const two = $("pair").checked;
  set("finalname", current?.name || "");
  show("removePdf", !!current);
  set(
    "refnames",
    two
      ? t("The arch + The steps", "拱桥 + 台阶")
      : refs
          .slice(0, 3)
          .map((x) => x.name)
          .join(" · ") + (refs.length > 3 ? " +" + (refs.length - 3) : ""),
  );
  show("removeRefs", two || refs.length);
  set(
    "srcnames",
    sources.slice(0, 3).map(path).join(" · ") + (sources.length > 3 ? " +" + (sources.length - 3) : ""),
  );
  const typed = $("paste").value.trim().length;
  set(
    "texState",
    sources.length ? " · " + sources.length + " .tex" : typed ? t(" · pasted", " · 已粘贴") : "",
  );
  show("removeTex", sources.length || typed);
  show("chooseRoot", sources.length > 1);
}
function setMain() {
  const first = node("option", "", t("Detect from source", "自动识别"));
  first.value = "";
  const names = sources.map(path).sort();
  $("master").replaceChildren(first, ...names.map((x) => node("option", "", x)));
}
function go(id) {
  $(id).focus({ preventScroll: true });
  $(id).scrollIntoView({ block: "start" });
}
function selectPDF(files, orig = false) {
  if (!files.length) return;
  if (orig) {
    refs = [];
    $("pair").checked = false;
  } else current = null;
  if (!files.every((x) => /\.pdf$/iu.test(x.name)) || (!orig && files.length !== 1)) {
    sync();
    fail("file");
    return;
  }
  if (files.length > 20) {
    sync();
    fail("large");
    return;
  }
  if (orig) refs = files;
  else current = files[0];
  sync();
}
function selectTeX(files) {
  if (!files.length) return;
  sources = files.filter(
    (f) =>
      /\.tex$/iu.test(f.name) &&
      !path(f)
        .split("/")
        .some((x) => x.startsWith(".")),
  );
  const problem = !sources.length ? "noTex" : sources.length > MAX_FILES ? "large" : "";
  if (problem) sources = [];
  setMain();
  sync();
  if (problem) fail(problem);
}
function removeTeX() {
  sources = [];
  $("paste").value = "";
  setMain();
  sync();
}
function clear() {
  current = null;
  refs = [];
  $("pair").checked = false;
  removeTeX();
  set(
    "status",
    t("Cleared. Downloads and clipboard contents remain.", "已清空。下载文件和剪贴板内容仍会保留。"),
  );
}
function locate(stage, part) {
  const area = {
    source: t("TeX", "源稿"),
    refs: t("Original PDF", "原件"),
    final: t("Final PDF", "成稿"),
  }[stage];
  return area ? area + (part ? " " + part : "") + " · " : "";
}
async function run(demo = "") {
  end(running);
  resultOff();
  let target = current,
    originals = $("pair").checked ? pair() : refs,
    tex = sources,
    chosen = $("master").value;
  if (demo) {
    target = built(demo);
    tex = examples[demo] ? [native(examples[demo].tex, demo + ".tex", "text/plain")] : [];
    originals = tex.length ? [] : pair();
    chosen = "";
  } else if ($("paste").value.trim()) {
    if (tex.length) {
      fail("mix");
      return;
    }
    tex = [native($("paste").value, "excerpt.tex", "text/plain")];
  }
  if (originals.length && !target) {
    fail("final");
    return;
  }
  if (!target && !tex.length) {
    fail("start");
    return;
  }
  const total = (a, n = 0) => a.reduce((size, f) => size + f.size, n);
  if (total(originals, target?.size || 0) > 96 * 1024 * 1024 || total(tex) > MAX_CHARS) {
    fail("large");
    return;
  }
  if (typeof Worker === "undefined" || typeof DecompressionStream === "undefined") {
    fail("modern");
    return;
  }
  const job = {
    timer: setTimeout(() => {
      if (job === running) fail("timeout");
    }, 90000),
  };
  running = job;
  const files = [];
  const meta = (f) => ({ name: f.name, size: f.size, index: files.push(f) - 1 });
  const request = {
    command: "inspect",
    current: target ? meta(target) : null,
    refs: originals.map(meta),
    tex: tex.map((f) => ({ path: path(f), file: meta(f) })),
    chosen,
  };
  show("cancel", true);
  $("run").disabled = true;
  $("check").setAttribute("aria-busy", "true");
  set("status", t("Reading locally…", "正在本地读取…"));
  try {
    const bytes = await new Response(
      new Blob([decode(code)]).stream().pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer();
    if (job !== running) return;
    job.url = URL.createObjectURL(new Blob([bytes], { type: "text/javascript" }));
    job.worker = new Worker(job.url);
    job.worker.onerror = () => {
      if (job === running) fail("unexpected");
    };
    job.worker.onmessageerror = job.worker.onerror;
    job.worker.onmessage = async ({ data }) => {
      if (job !== running || data?.channel !== "paper") return;
      if (Number.isInteger(data.read)) {
        const index = data.read;
        try {
          const buf = await files[index].arrayBuffer();
          if (job === running) job.worker.postMessage({ command: "buffer", index, buf }, [buf]);
        } catch {
          if (job === running) fail("transfer");
        }
        return;
      }
      const where = locate(data.stage, data.part);
      if (data.progress) {
        set("status", where + data.current + " / " + data.total);
        return;
      }
      if (data.error) {
        fail(data.error, where);
        return;
      }
      if (!data.result) return;
      try {
        render(data.result, demo, t, downloadPDF, $("summary"), $("review"));
        end(job);
        set(
          "status",
          demo
            ? t("Example only. Your files above are unchanged.", "本次只读内置样本，已选文件保持不变。")
            : t("Local check complete.", "本地检查完成。"),
        );
        set("report-title", demo ? t("Example result", "样本结果") : t("Review", "复查结果"));
        show("results", true);
        go("report-title");
      } catch {
        fail("unexpected");
      }
    };
    job.worker.postMessage(request);
  } catch {
    if (job === running) fail("modern");
  }
}
for (const [name, select] of [
  ["current", selectPDF],
  ["refs", (f) => selectPDF(f, true)],
  ["sources", selectTeX],
  ["folder", selectTeX],
]) {
  $(name).addEventListener("change", (ev) => {
    const files = Array.from(ev.currentTarget.files);
    ev.currentTarget.value = "";
    select(files);
  });
}
for (const control of document.querySelectorAll("[data-choice]"))
  control.onclick = () => sample(control.dataset.choice);
$("pair").onchange = () => {
  if ($("pair").checked) refs = [];
  sync();
};
$("master").onchange = sync;
$("removePdf").onclick = () => {
  current = null;
  sync();
};
$("removeRefs").onclick = () => {
  refs = [];
  $("pair").checked = false;
  sync();
};
$("removeTex").onclick = removeTeX;
$("paste").oninput = sync;
$("clear").onclick = clear;
$("run").onclick = () => run();
$("cancel").onclick = () => {
  end(running);
  resultOff();
  set("status", t("Stopped.", "已停止。"));
};
$("offline").onclick = () =>
  saveAs(t("figure-text.html", "图像描述复查.html"), clean, "text/html;charset=utf-8");
$("cards").onclick = () => saveAs("merge-cards.zip", decode(cards), "application/zip");
$("bundle").onclick = () => saveAs("figure-examples.zip", decode(archive), "application/zip");
$("showKeep").onclick = () => run("kept");
$("showFlat").onclick = () => run("flat");
$("showPartial").onclick = () => run("partial");
$("own").onclick = () => {
  $("pair").checked = true;
  refs = [];
  sync();
  go("check-title");
};
$("example").onclick = () => run(variant);
$("down-example").onclick = () => downloadPDF(variant);
if (location.protocol === "file:") {
  $("switch").href = "https://tryu-ai.github.io/markdown-attachment-check/paper/" + (zh ? "" : "zh/");
  $("switch").textContent += " ↗";
}
window.addEventListener("dragover", (e) => {
  if (Array.from(e.dataTransfer.types).includes("Files")) e.preventDefault();
});
window.addEventListener("drop", (e) => {
  if (Array.from(e.dataTransfer.types).includes("Files")) e.preventDefault();
});
for (const event of ["dragenter", "dragover", "dragleave", "drop"]) {
  $("drop").addEventListener(event, (e) => {
    e.preventDefault();
    $("drop").classList.toggle("over", event === "dragenter" || event === "dragover");
    if (event === "drop") selectPDF(Array.from(e.dataTransfer.files));
  });
}
addEventListener("pagehide", () => {
  end(running);
  clear();
});
sample(variant);
sync();
