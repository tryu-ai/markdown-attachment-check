import { dictionary, words, reason, cleanLabel } from "./words.mjs";
import { reportText } from "./text.mjs";
import { summary, asRelative, groups } from "./check.mjs";
import { example, lighthouse, bridge } from "./pictures.mjs";

const zh = document.documentElement.lang === "zh-CN";
const t = (a, b) => (zh ? b : a);
const find = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString(zh ? "zh-CN" : "en-US");
const w = words(zh);
const set = (id, text) => {
  find(id).textContent = text;
};
function make(name, text, cls) {
  const dom = document.createElement(name);
  if (text !== undefined) dom.textContent = text;
  if (cls) dom.className = cls;
  return dom;
}
const show = (id, visible = true) => (find(id).hidden = !visible);
const mark = (id, active) => find(id).setAttribute("aria-pressed", String(active));
const listen = (id, fn) => find(id).addEventListener("click", fn);
const slots = ["prior", "current"];
function humanSize(size) {
  return size < 1024
    ? fmt(size) + " B"
    : size < 1048576
      ? (size / 1024).toFixed(1) + " KiB"
      : (size / 1048576).toFixed(1) + " MiB";
}

function compute(data, progress) {
  if (!globalThis.Worker || !globalThis.crypto?.subtle) throw Error("local");
  const path = URL.createObjectURL(new Blob([__WORKER__], { type: "text/javascript" }));
  let stopped = false,
    job,
    done;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (job) job.terminate();
    URL.revokeObjectURL(path);
    done?.(null);
  };
  let promise = new Promise((resolve, reject) => {
    done = resolve;
    try {
      job = new Worker(path);
      job.onerror = (event) => {
        event.preventDefault();
        reject(Error("local"));
      };
      job.onmessageerror = () => reject(Error("local"));
      job.onmessage = async (event) => {
        const { result, error, progress: info } = event.data;
        if (stopped) return;
        if (event.data.read) {
          const [side, i] = event.data.read;
          try {
            if (!slots.includes(side) || !Number.isSafeInteger(i) || i < 0) throw Error("read");
            const bytes = await data[side][i].file.arrayBuffer();
            if (!stopped) job.postMessage({ kind: "bytes", bytes }, [bytes]);
          } catch {
            if (!stopped) job.postMessage({ kind: "bytes" });
          }
          return;
        }
        if (info) progress?.(...info);
        if (error) reject(Error(error));
        else if (result) resolve(result);
      };
      if (data.demo) job.postMessage(data);
      else {
        const describe = (entries) => entries?.map(({ file, path }) => ({ path, size: file.size }));
        job.postMessage({
          current: describe(data.current),
          prior: describe(data.prior),
          search: data.search,
        });
      }
    } catch {
      reject(Error("local"));
    }
  }).finally(stop);
  return { promise, stop };
}

let mode = "pair",
  selection = {},
  working = null,
  report = null,
  exampleReport = false;
let pending = 0,
  collecting = false;
function hideReport() {
  show("report", false);
  report = null;
  exampleReport = false;
  find("list").replaceChildren();
  find("filters").replaceChildren();
  find("search").value = "";
  for (const tag of ["scope", "headline", "insight", "pageInfo"]) set(tag, "");
}
function clear() {
  pending++;
  collecting = false;
  if (working) working.stop();
  working = null;
  selection = {};
  for (const slot of slots) find("input-" + slot).value = "";
  hideReport();
  set("error", "");
  set("progress", "");
  refresh();
}
function switchMode(next) {
  if (next === mode) return;
  mode = next;
  clear();
}
function refresh() {
  const cmp = mode === "pair",
    busy = Boolean(working) || collecting;
  mark("pair", cmp);
  mark("single", !cmp);
  show("box-prior", cmp);
  find("slots").classList.toggle("one", !cmp);
  set(
    "title-current",
    cmp ? t("After the move", "迁移后的文件夹") : t("Folder to check", "待检查的文件夹"),
  );
  find("box-current").querySelector(".place span").textContent = cmp ? "B" : "1";
  find("input-current").setAttribute("aria-label", find("title-current").textContent);
  for (const slot of slots) {
    const chosen = selection[slot];
    const n = chosen?.length;
    const label = chosen ? fmt(n) + t(" selected", " 项已选") : t("Choose folder", "选择文件夹");
    set("picked-" + slot, label);
    find("box-" + slot).classList.toggle("selected", !!chosen);
    find("pick-" + slot).disabled = busy;
  }
  set(
    "support",
    cmp
      ? t(
          "Choose or drop unpacked folders with your .md files and attachments.",
          "选择或拖入解压后的文件夹，需包含 .md 文件和附件。",
        )
      : t(
          "Choose the parent folder to test what happens if you merge attachments by name.",
          "选择包含笔记和附件的上级目录，模拟同名文件只留一份的结果。",
        ),
  );
  const ready = !!selection.current && (!cmp || !!selection.prior);
  show("controls", Boolean(busy || selection.current || selection.prior));
  find("run").disabled = busy || !ready;
  set(
    "run",
    busy
      ? t("Checking…", "检查中…")
      : ready
        ? t("Check attachments  →", "开始检查  →")
        : t("Choose both folders", "请选两个文件夹"),
  );
  set("clear", busy ? t("Cancel", "取消") : t("Clear", "清空"));
  find("pair").disabled = busy;
  find("single").disabled = busy;
  find("inspect").disabled = busy || !demoResult || Boolean(report && !exampleReport);
}
function onProblem(e) {
  set("progress", "");
  set("error", w.errors[e.message] || w.errors.failed);
}
function receive(slot, items) {
  if (!items.length) throw new Error("noFiles");
  if (items.length > 80000) throw new Error("tooManyFiles");
  selection[slot] = items;
  hideReport();
  set("progress", "");
  set("error", "");
  refresh();
}

// Ask for the handle during the drop event. Some browsers cannot enumerate
// legacy entries from an offline document, even when a handle works.
async function readDrop(item, id) {
  const entry = item.webkitGetAsEntry?.();
  let handle;
  try {
    handle = await item.getAsFileSystemHandle?.();
  } catch {}
  if (id !== pending) return [];
  if (handle?.kind !== "directory" || typeof handle.values !== "function") return walkDrop(entry, id);
  const output = [],
    folders = [[handle, ""]];
  while (folders.length && id === pending) {
    const [dir, prefix] = folders.pop();
    for await (const child of dir.values()) {
      if (id !== pending) return [];
      if (child.kind === "directory") {
        folders.push([child, prefix + child.name + "/"]);
        continue;
      }
      if (child.kind !== "file") throw Error("tryPicker");
      if (output.length >= 80000) throw Error("tooManyFiles");
      const file = await child.getFile();
      if (id !== pending) return [];
      output.push({ path: prefix + child.name, file });
      if (!(output.length % 100)) set("progress", w.stages.listing + " · " + fmt(output.length));
    }
  }
  return output;
}
async function walkDrop(root, id) {
  if (!root?.isDirectory) throw Error("tryPicker");
  const output = [],
    folders = [[root, ""]];
  while (folders.length) {
    const [dir, prefix] = folders.pop(),
      reader = dir.createReader();
    for (;;) {
      const batch = await new Promise((yes, no) => reader.readEntries(yes, no));
      if (!batch.length) break;
      for (const e of batch) {
        if (pending !== id) return [];
        if (e.isDirectory) folders.push([e, prefix + e.name + "/"]);
        else if (e.isFile) {
          if (output.length === 80000) throw Error("tooManyFiles");
          const file = await new Promise((yes, no) => e.file(yes, no));
          if (id !== pending) return [];
          output.push({ path: prefix + e.name, file });
          if (!(output.length % 100)) set("progress", w.stages.listing + " · " + fmt(output.length));
        }
      }
    }
  }
  return output;
}
for (const slot of slots) {
  const inp = find("input-" + slot),
    box = find("box-" + slot);
  listen("pick-" + slot, () => {
    if (!working && !collecting) inp.click();
  });
  inp.addEventListener("change", () => {
    const files = Array.from(inp.files || []);
    inp.value = "";
    if (!files.length || working || collecting) return;
    try {
      const roots = new Set();
      const items = files.map((file) => {
        const rel = file.webkitRelativePath || "",
          n = rel.indexOf("/");
        if (n < 1) throw Error("oneFolder");
        roots.add(rel.slice(0, n));
        return { path: rel.slice(n + 1), file };
      });
      if (roots.size !== 1) throw Error("oneFolder");
      receive(slot, items);
    } catch (e) {
      delete selection[slot];
      hideReport();
      onProblem(e);
      refresh();
    }
  });
  box.ondragover = (e) => {
    e.preventDefault();
    if (!working && !collecting) {
      box.classList.add("over");
      e.dataTransfer.dropEffect = "copy";
    }
  };
  box.ondragleave = (e) => {
    if (!box.contains(e.relatedTarget)) box.classList.remove("over");
  };
  box.ondrop = async (e) => {
    e.preventDefault();
    box.classList.remove("over");
    if (working || collecting) return;
    const id = ++pending;
    collecting = true;
    hideReport();
    set("error", "");
    set("progress", w.stages.listing + "…");
    refresh();
    try {
      const items = Array.from(e.dataTransfer?.items || []);
      if (items.length !== 1) throw Error("oneFolder");
      const files = await readDrop(items[0], id);
      if (id === pending) receive(slot, files);
    } catch (err) {
      if (id === pending) {
        delete selection[slot];
        onProblem(Object.hasOwn(w.errors, err?.message) ? err : Error("tryPicker"));
      }
    } finally {
      if (id === pending) {
        collecting = false;
        refresh();
      }
    }
  };
}
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => e.preventDefault());
listen("pair", () => switchMode("pair"));
listen("single", () => switchMode("single"));
listen("clear", clear);
listen("run", async () => {
  if (working || collecting || !selection.current || (mode === "pair" && !selection.prior)) return;
  const id = ++pending;
  hideReport();
  set("error", "");
  set("progress", w.stages.reading + "…");
  try {
    working = compute(selection, (source, kind, i, n) => {
      if (id !== pending) return;
      const head = mode === "pair" && source !== "both" ? (source === "prior" ? "A" : "B") + " · " : "";
      set("progress", head + w.stages[kind] + " " + fmt(i) + " / " + fmt(n));
    });
    refresh();
    const result = await working.promise;
    if (id !== pending || !result) return;
    set("progress", "");
    render(result, false);
  } catch (e) {
    if (id === pending) onProblem(e);
  } finally {
    if (id === pending) {
      working = null;
      refresh();
    }
  }
});
listen("dismiss", () => {
  if (!exampleReport) {
    clear();
    find(mode === "pair" ? "pick-prior" : "pick-current").focus();
    return;
  }
  hideReport();
  refresh();
  find("inspect").focus();
});
window.addEventListener("pagehide", clear);

const sampleArt = new Map([
  [lighthouse, t("Lighthouse", "灯塔")],
  [bridge, t("Bridge", "石桥")],
]);
let demo = "swap",
  index = 0,
  demoResult = null,
  demoTask = null;
function paint(id, asset) {
  const img = find(id),
    isSample = sampleArt.has(asset);
  img.hidden = !isSample;
  if (isSample) {
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(asset);
    img.alt = sampleArt.get(asset);
  } else {
    img.removeAttribute("src");
    img.alt = "";
  }
}
function examplePane() {
  const data = example(demo),
    result = demoResult;
  const n = index ? "02-bridge.md" : "01-lighthouse.md";
  const a = index ? "valley/cover.svg" : "coast/cover.svg";
  const b =
    demo === "swap"
      ? index
        ? "coast/cover.svg"
        : "valley/cover.svg"
      : demo === "move"
        ? index
          ? "pictures/valley.svg"
          : "pictures/harbor.svg"
        : a;
  set("exampleNote", n);
  set("nextNote", index + 1 + " / 2   →");
  paint("preImg", data.prior[a]);
  paint("postImg", data.current[b]);
  show("absent", !data.current[b]);
  set("oldFile", a.split("/").at(-1));
  set("newFile", b.split("/").at(-1));
  for (const k of ["swap", "move", "missing"]) mark("show-" + k, k === demo);
  if (!result) return;
  const row = result.rows.find((r) => r.after?.n === n);
  const equal = row?.state === "same",
    different = row?.state === "changed";
  const style = equal ? "good" : different ? "bad" : "lost";
  find("board").dataset.state = style;
  set("exIcon", equal ? "✓" : different ? "≠" : "!");
  const head = equal
    ? t("Same file, new name.", "改了名，内容一致。")
    : different
      ? t("Both links work. Wrong picture.", "链接能打开，配图换了。")
      : t("Broken path. Original found.", "链接断了，原件还在。");
  set("verdict", equal && demo === "missing" ? t("This one still matches.", "这一处依然匹配。") : head);
  set(
    "verdictText",
    equal
      ? demo === "missing"
        ? t("The other note needs a repair.", "另一篇笔记需要修复。")
        : t("Both attachments match the originals.", "两处引用的文件内容都与原件相同。")
      : different
        ? t(
            "Both files are called cover.svg. Their contents differ.",
            "两份文件都叫 cover.svg，内容却不同。",
          )
        : t("Look in ", "原件在 ") + (row?.copies?.[0] || ""),
  );
}
async function changeDemo(next) {
  if (working || collecting) return;
  if (exampleReport) hideReport();
  demoTask?.stop();
  demo = next;
  index = 0;
  demoResult = null;
  examplePane();
  refresh();
  set("verdict", t("Checking both notes…", "正在检查两篇笔记…"));
  set("verdictText", "");
  set("demoError", "");
  try {
    const active = compute({ demo });
    demoTask = active;
    const result = await active.promise;
    if (!result || demoTask !== active) return;
    demoResult = result;
    examplePane();
  } catch {
    set("verdict", t("Local checks unavailable", "无法启动本地检查"));
    set("verdictText", w.errors.local);
  } finally {
    refresh();
  }
}
for (const k of ["swap", "move", "missing"]) listen("show-" + k, () => changeDemo(k));
listen("nextNote", () => {
  index = 1 - index;
  examplePane();
});
listen("inspect", () => {
  if (demoResult && !working && (!report || exampleReport)) render(demoResult, true);
});

let group = "all",
  pno = 0;
const PAGE = 24;
function render(v, isExample) {
  report = v;
  exampleReport = isExample;
  const { counts: c, before: b, current: a, paired: p, flat: f } = v;
  const head = isExample ? t("Example report", "样例报告") : t("Local report", "本地报告");
  set("typeReport", head);
  let lead;
  if (p) {
    if (c.changed)
      lead = t(
        fmt(c.changed) + (c.changed === 1 ? " target changed" : " targets changed"),
        fmt(c.changed) + " 处指向了不同内容",
      );
    else if (!p.checked) lead = t("No file pairs compared", "没有完成内容比对的附件");
    else
      lead = t(
        fmt(c.same) + (c.same === 1 ? " file match" : " file matches"),
        fmt(c.same) + " 处文件内容相同",
      );
  } else {
    lead = t(
      fmt(a.resolved) + " of " + fmt(a.attachments) + " attachment paths resolve",
      fmt(a.attachments) + " 处附件引用，" + fmt(a.resolved) + " 处路径可用",
    );
  }
  set("headline", lead);
  const read = (x) => fmt(x.read) + " / " + fmt(x.notes);
  const metrics = [];
  if (p)
    metrics.push(
      t(
        "Read " + read(b) + " original notes and " + read(a) + " current notes.",
        "已读原笔记 " + read(b) + " 篇，新笔记 " + read(a) + " 篇。",
      ),
      t(
        "Compared " +
          fmt(p.checked) +
          " of " +
          fmt(p.slots) +
          " paired attachment positions in " +
          fmt(p.notes) +
          " paired notes.",
        fmt(p.notes) +
          " 篇笔记共配对 " +
          fmt(p.slots) +
          " 处附件，完成 " +
          fmt(p.checked) +
          " 处内容比对。",
      ),
    );
  else
    metrics.push(
      t(
        "Read " + read(a) + " notes. Checked " + fmt(a.noteLinks) + " note references.",
        "读取 " + read(a) + " 篇笔记，检查 " + fmt(a.noteLinks) + " 处笔记引用。",
      ),
    );
  const skipped = a.excluded + (b?.excluded || 0);
  if (skipped) metrics.push(t(fmt(skipped) + " entries excluded.", fmt(skipped) + " 项未纳入。"));
  if (c.unpaired || c.skipped || c.check || c.gap || c.recovered)
    metrics.push(t("Review open items below.", "请核对下方未确认项。"));
  set("scope", metrics.join(" "));
  const info = [];
  if (f) {
    if (f.conflicts)
      info.push(
        t(
          "If you kept only one file per exact name, at least " +
            fmt(f.minimum) +
            " of " +
            fmt(f.refsInConflicts) +
            " references in " +
            fmt(f.conflicts) +
            " conflicting names would change. Keep the subfolders.",
          "发现 " +
            fmt(f.conflicts) +
            " 个文件名对应不同内容。如果每个名字只留一份，相关的 " +
            fmt(f.refsInConflicts) +
            " 处引用至少有 " +
            fmt(f.minimum) +
            " 处会改变。请保留子目录。",
        ),
      );
    else if (!f.resolved)
      info.push(
        t(
          "No local attachment targets resolved. Check for both the notes and attachments under the selected folder.",
          "未能定位本地附件。请确认所选文件夹同时包含笔记和附件。",
        ),
      );
    else if (f.repeated === f.skipped && f.skipped)
      info.push(t("None of the repeated names could be compared.", "重名文件均未完成比对。"));
    else
      info.push(
        t(
          "Among checked attachment targets, no exact filename referred to different bytes.",
          "在已核对的附件中，没有发现同名但内容不同的文件。",
        ),
      );
    if (f.skipped)
      info.push(
        t(
          fmt(f.skipped) + " name groups could not be compared.",
          fmt(f.skipped) + " 个重名组未完成核对。",
        ),
      );
  }
  if (p?.withCopy)
    info.push(
      t(
        "Found the original bytes elsewhere for " +
          fmt(p.withCopy) +
          " positions. Open a row for the path.",
        "有 " + fmt(p.withCopy) + " 处在新目录找到了与原件内容相同的文件。展开可查看路径。",
      ),
    );
  if (
    !isExample &&
    (selection.current || []).some((e) => e.path.split("/").at(-1) === "export-report.md")
  )
    info.push(
      t(
        "Review export-report.md for anything the export left out.",
        "请打开 export-report.md 查看导出时的遗漏。",
      ),
    );
  set("insight", info.join(" "));
  show("insight", !!info.length);
  find("filters").replaceChildren();
  group = "all";
  pno = 0;
  find("search").value = "";
  for (const key of ["all", ...groups]) {
    const count = key === "all" ? v.rows.length : c[key];
    if (!count && key !== "all") continue;
    const b = make("button", (key === "all" ? t("All", "全部") : w.groups[key]) + "  " + fmt(count));
    b.dataset.key = key;
    b.onclick = () => {
      group = key;
      pno = 0;
      list();
    };
    find("filters").append(b);
  }
  show("report", true);
  list();
  refresh();
  find("report").focus({ preventScroll: true });
  find("report").scrollIntoView({ block: "start" });
}
function rowUI(r) {
  const dom = make("details", undefined, "result " + r.state);
  const top = make("summary"),
    tag = make("span", w.groups[r.state], "tag");
  const at = r.after || r.before;
  const head = make("div", undefined, "resulthead");
  const origin = at.n + (at.line ? ":" + at.line : "");
  const primary = r.state === "collision" ? r.sample[0].p.split("/").at(-1) : origin;
  head.append(make("bdi", cleanLabel(primary), "rid"));
  if (r.minimum)
    head.append(
      make(
        "span",
        t(
          "At least " + fmt(r.minimum) + " of " + fmt(r.references) + " references would change",
          fmt(r.references) + " 处引用中至少改变 " + fmt(r.minimum) + " 处",
        ),
        "fine",
      ),
    );
  else if (at.p || at.want) head.append(make("bdi", cleanLabel(at.p || at.want), "path"));
  else if (r.before?.p) head.append(make("bdi", cleanLabel(r.before.p), "path"));
  else head.append(make("span", reason(r, w), "fine"));
  top.append(
    tag,
    head,
    make("span", r.matches ? t("Original found", "找到原件") : "", "matched"),
    make("span", "+", "plus"),
  );
  dom.append(top);
  function entry(label, k) {
    const item = make("div", undefined, "fact");
    item.append(make("span", label, "hint"), make("bdi", cleanLabel(k), "path"));
    return item;
  }
  let rendered = false;
  dom.addEventListener("toggle", () => {
    if (!dom.open || rendered) return;
    rendered = true;
    const wrap = make("div", undefined, "expand");
    wrap.append(make("p", reason(r, w)));
    if (r.sample) {
      for (const x of r.sample) {
        wrap.append(
          entry(t("Version · " + x.count + " links", "一种内容 · " + x.count + " 处"), x.p),
          entry(t("Example", "一处引用"), x.n + ":" + x.line),
        );
      }
      const files = make("details", undefined, "files");
      files.append(make("summary", t("List of " + r.files + " paths", "查看 " + r.files + " 条路径")));
      for (const name of r.paths) files.append(make("bdi", cleanLabel(name), "path"));
      wrap.append(files);
    } else {
      for (const [x, prefix, hash] of [
        [r.before, t("Before", "之前"), r.original],
        [r.after, t("Current", "当前"), r.observed],
      ]) {
        if (!x) continue;
        wrap.append(entry(prefix, x.n + (x.line ? ":" + x.line : "")));
        if (x.p || x.want)
          wrap.append(entry(x.p ? t("File", "文件") : t("Expected", "应在"), x.p || x.want));
        if (x.size !== undefined) wrap.append(entry(t("Size", "大小"), humanSize(x.size)));
        if (hash) wrap.append(entry("SHA-256", hash));
        if (x.options) {
          const word = t(
            "Filename hints. The contents may differ.",
            "同名或相近路径，仅供核对，内容可能不同。",
          );
          wrap.append(make("p", word, "hint"));
          for (const p of x.options) wrap.append(entry(t("Possible", "候选"), p));
        }
      }
    }
    if (r.matches) {
      const match = make("div", undefined, "originals");
      match.append(
        make(
          "strong",
          r.matches > 3
            ? t(
                fmt(r.matches) + " matching copies · first three",
                fmt(r.matches) + " 份与原件内容相同，列出前三份",
              )
            : t("Matches the original SHA-256", "与原文件 SHA-256 相同"),
        ),
      );
      for (const p of r.copies) {
        match.append(entry(t("Copy", "副本"), p));
        if (r.after && !r.after.wiki)
          match.append(entry(t("Relative path", "相对路径"), asRelative(r.after.n, p)));
      }
      match.append(
        make(
          "p",
          t(
            "Verify the file before editing. Preserve any original page or section fragment.",
            "改动前请打开文件确认，保留原来的页码或小节标记。",
          ),
          "hint",
        ),
      );
      wrap.append(match);
    }
    if (r.unavailable || r.searchPartial)
      wrap.append(make("p", t("The copy search was incomplete.", "副本查找未全部完成。"), "fine"));
    dom.append(wrap);
  });
  return dom;
}
function list() {
  if (!report) return;
  const term = find("search").value.trim().toLocaleLowerCase();
  const found = report.rows.filter(
    (r) =>
      (group === "all" || group === r.state) &&
      (!term ||
        [
          r.before?.n,
          r.before?.p,
          r.before?.want,
          r.after?.n,
          r.after?.p,
          r.after?.want,
          ...(r.copies || []),
          ...(r.paths || []),
        ].some((v) => v?.toLocaleLowerCase().includes(term))),
  );
  for (const b of find("filters").children)
    b.setAttribute("aria-pressed", String(group === b.dataset.key));
  const first = pno * PAGE,
    pg = found.slice(first, first + PAGE),
    dom = find("list");
  dom.replaceChildren(...pg.map(rowUI));
  if (!pg.length)
    dom.append(
      make(
        "p",
        term
          ? t("No matching paths.", "没有匹配的路径。")
          : t(
              "No rows in this view. Check the folder scope and supported syntax.",
              "此视图暂无条目。请检查所选目录和支持的语法。",
            ),
        "empty",
      ),
    );
  find("back").disabled = pno === 0;
  find("next").disabled = first + PAGE >= found.length;
  show("pagination", found.length > PAGE);
  set("pageInfo", fmt(first + 1) + "–" + fmt(first + pg.length) + " / " + fmt(found.length));
}
find("search").addEventListener("input", () => {
  pno = 0;
  list();
});
listen("back", () => {
  if (pno > 0) {
    pno--;
    list();
    find("filters").scrollIntoView();
  }
});
listen("next", () => {
  pno++;
  list();
  find("filters").scrollIntoView();
});
function save(data, file, mime) {
  const a = make("a"),
    url = URL.createObjectURL(new Blob([data], { type: mime }));
  a.href = url;
  a.download = file;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
listen("summary", () => {
  if (report)
    save(
      JSON.stringify({ ...summary(report), example: exampleReport }, null, 2) + "\n",
      "attachment-counts.json",
      "application/json",
    );
});
listen("details", () => {
  if (report)
    save(
      (exampleReport ? t("Example\n", "样例\n") : "") + reportText(report, zh),
      "attachment-paths.txt",
      "text/plain;charset=utf-8",
    );
});
// A renamed offline copy should never link to a different local index file.
if (location.protocol === "file:") {
  const own = new URL(location.href);
  own.hash = "";
  own.search = "";
  for (const a of document.querySelectorAll('a[download][href="index.html"]')) a.href = own.href;
  if (!own.pathname.endsWith("/index.html")) {
    const lang = find("language");
    lang.href = document.querySelector('link[hreflang="' + lang.lang + '"]').href;
    lang.referrerPolicy = "no-referrer";
    lang.title = t("Open the Chinese page online", "在线打开英文版");
  }
}
if (location.hash === "#one") mode = "single";
refresh();
changeDemo(["#move", "#missing"].includes(location.hash) ? location.hash.slice(1) : "swap");

const study = { both: [15087, 7675, 56], data: [8981, 5102, 10], ml: [6106, 2573, 46] };
for (const key of Object.keys(study))
  listen("study-" + key, () => {
    const [total, flat, local] = study[key];
    for (const k of Object.keys(study)) mark("study-" + k, key === k);
    set("studyTotal", fmt(total));
    set("flatValue", fmt(flat));
    set("localValue", fmt(local));
    find("flatBar").style.width = (100 * flat) / total + "%";
    find("localBar").style.width = (100 * local) / total + "%";
  });
