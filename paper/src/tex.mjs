// Read literal document structure without evaluating the manuscript.
export const MAX_FILES = 400,
  MAX_CHARS = 6 * 1024 * 1024,
  MAX_ROWS = 1800;
const supported =
  /^(?:figure\*?|[tT]easerfigure|marginfigure|table\*?|margintable|sideways(?:figure|table)\*?)$/;
const sample =
  /^(?:[vV]erbatim\*?|[vV]erbatimOut|BVerbatim|lstlisting\*?|minted\*?|comment|filecontents\*?|luacode\*?|pycode|codeexample)$/;
const conditional =
  /^if(?:true|false|pdf|draft|x|num|odd|case|defined|dim|hmode|mmode|vmode|cat|csname|[A-Za-z@]*)$/;
const trim = (value) => (value || "").replace(/\s+/gu, " ").trim();
export const plain = trim;
export function canonical(value) {
  return trim((value || "").normalize("NFC").replace(/\\([%$#&_{}])/gu, "$1"));
}
export function fileLike(value) {
  return /^(?:[^<>|\n]{0,300}[/\\])?[^\s/\\<>|]+\.(?:svgz?|jpe?g|tiff?|gif|apng|png|webp|pdf|bmp|eps|ps|avif|wmf|emf|heic|jfif)$/iu.test(
    trim(value),
  );
}
export function placeholder(value) {
  return /^(?:[\s…._\-!?]+$|(?:to[\s-]?do|tbd|xxx|fixme|to (?:be )?(?:added|filled in)|figure description|placeholder|description here|alt text|待补(?:充)?|待填写|占位)(?:$|\s*[:：]|\s*[.!?\-。]*$)|please (?:describe|replace)\b)/iu.test(
    trim(value),
  );
}
export function problem(code) {
  const error = new Error(code);
  error.kind = code;
  return error;
}
function resolve(base, target) {
  if (/^[a-z]:|^[/~]|[\\%#$\u0000]/iu.test(target)) return null;
  const out = [];
  for (const part of (base ? base + "/" + target : target).split("/")) {
    if (part === "..") {
      if (!out.pop()) return null;
    } else if (part && part !== ".") out.push(part);
  }
  return out.join("/");
}
const dirname = (s) => s.slice(0, Math.max(s.lastIndexOf("/"), 0));
// Split keys only at top-level commas. Image alternatives can contain commas
// and groups such as alt={A pair, marked \textbf{a} and \textbf{b}.}
function options(s) {
  const keys = [];
  let depth = 0,
    start = 0;
  for (let k = 0; k <= s.length; k++) {
    if (s[k] === "\\") {
      k++;
      continue;
    }
    if (s[k] === "{") depth++;
    if (s[k] === "}") depth--;
    if ((s[k] === "," && !depth) || k === s.length) {
      const part = s.slice(start, k).trim(),
        m = /^alt\s*=\s*([\s\S]*)$/u.exec(part);
      if (m) keys.push(m[1].replace(/^\{([\s\S]*)\}$/u, "$1"));
      start = k + 1;
    }
  }
  return keys;
}

function tokens(file) {
  const s = file.text.replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n");
  const list = [];
  let pos = 0,
    line = 1,
    at = 1,
    chars = 0;
  function push(type, fields = {}) {
    if (list.length >= 40000) throw problem("large");
    list.push({ type, path: file.path, line: at, ...fields });
  }
  function warn(code) {
    push("warn", { code });
  }
  function take() {
    if (++chars > 4 * s.length + 1000) throw problem("large");
    const ch = s[pos++];
    if (ch === "\n") line++;
    return ch || "";
  }
  function comment() {
    while (pos < s.length && take() !== "\n") {}
    while (pos < s.length && /[ \t]/u.test(s[pos])) take();
  }
  function space() {
    while (pos < s.length) {
      if (s[pos] === "%") comment();
      else if (/\s/u.test(s[pos])) take();
      else break;
    }
  }
  function group(left = "{", must = false) {
    space();
    if (s[pos] !== left) {
      if (must) warn("syntax");
      return null;
    }
    const right = left === "{" ? "}" : "]";
    let depth = 0,
      out = "";
    take();
    while (pos < s.length) {
      let c = take();
      if (c === "%") {
        comment();
        continue;
      }
      if (c === "\\") {
        out += c + take();
        continue;
      }
      if (c === right && depth === 0) return out;
      if (c === "{") depth++;
      if (c === "}" && --depth < 0) {
        warn("syntax");
        return null;
      }
      if (depth > 150 || out.length > 131072) throw problem("large");
      out += c;
    }
    warn("syntax");
    return null;
  }
  const arg = () => group("{", true);
  const opt = () => group("[");
  const starred = () => {
    if (s[pos] === "*") take();
  };
  function control() {
    if (!/[a-zA-Z@]/u.test(s[pos] || "")) return take();
    let name = "";
    while (pos < s.length && /[a-zA-Z@]/u.test(s[pos])) name += take();
    return name;
  }
  function def(name) {
    starred();
    space();
    if (/^(?:g|e|x)?def$/u.test(name)) {
      while (pos < s.length && s[pos] !== "{") {
        if (s[pos] === "%") comment();
        else if (take() === "\\") control();
      }
    } else {
      if (s[pos] === "\\") {
        take();
        control();
      } else arg();
      if (name.includes("Document")) arg();
      else {
        opt();
        opt();
      }
    }
    let body = arg() || "";
    if (/environment/iu.test(name)) body += " " + (arg() || "");
    if (/\\(?:Description|input|include|begin|end|caption|alt|label)/u.test(body)) warn("dynamic");
  }
  while (pos < s.length) {
    at = line;
    let c = take();
    if (c === "%") {
      comment();
      continue;
    }
    if (c !== "\\") continue;
    const name = control();
    if (
      /^(?:(?:new|renew|provide|DeclareRobust)(?:command|Command|environment)|(?:New|Renew|Provide|Declare)Document(?:Environment|Command)|(?:g|e|x)?def)$/u.test(
        name,
      )
    ) {
      def(name);
      continue;
    }
    if (name === "verb" || name === "lstinline") {
      starred();
      if (name === "lstinline") opt();
      const sep = take();
      if (sep === "{") {
        pos--;
        group();
      } else {
        while (pos < s.length && s[pos] !== "\n" && s[pos] !== sep) take();
        if (s[pos] === sep) take();
        else warn("syntax");
      }
      continue;
    }
    if (name === "begin" || name === "end") {
      const env = (arg() || "").trim();
      if (name === "begin" && sample.test(env)) {
        const key = "\\end{" + env + "}",
          end = s.indexOf(key, pos);
        if (end < 0) {
          warn("syntax");
          break;
        }
        while (pos < end + key.length) take();
      } else if (env === "document") {
        push(name, { env });
        if (name === "end") break;
      } else if (supported.test(env) || /^sub(?:figure|table)$/u.test(env)) push(name, { env });
      continue;
    }
    if (name === "endinput") break;
    if (name === "documentclass") {
      opt();
      push("root", { value: arg() });
      continue;
    }
    if (name === "input" || name === "include") {
      space();
      let value = group();
      if (value === null) {
        value = "";
        while (pos < s.length && !/[\s%{}\\]/u.test(s[pos])) value += take();
      }
      push("input", { value: value.trim() });
      continue;
    }
    if (name === "includegraphics") {
      starred();
      const keys = options(opt() || "");
      opt();
      let target = arg();
      if (keys.length > 1) warn("syntax");
      push("img", { value: target || "", alt: keys.at(-1) ?? null });
      continue;
    }
    if (name === "caption" || name === "Description" || name === "label") {
      if (name === "caption") starred();
      const short = name === "label" ? null : opt();
      push(name, { short, value: arg() || "" });
      continue;
    }
    if (name === "appendix") {
      push("appendix");
      continue;
    }
    if (
      conditional.test(name) ||
      /^(?:includeonly|import|subimport|includefrom|subfile|subincludefrom|InputIfFileExists|csname|catcode|usepackagewithoptions)$/u.test(
        name,
      )
    )
      warn("dynamic");
  }
  return list;
}

function itemNotes(row) {
  const notes = new Set();
  const long = row.descriptions.map((x) => x.value);
  const keys = row.images.flatMap((x) => (x.alt == null ? [] : [x.alt]));
  if (!long.length) notes.add("noLong");
  for (const d of row.descriptions) {
    if (!trim(d.value)) notes.add(trim(d.short) ? "shortOnly" : "blank");
  }
  if (keys.some((x) => !trim(x))) notes.add("blankAlt");
  if (long.length > 1 || row.captions.length > 1) notes.add("many");
  if (row.images.length > 1) notes.add("panels");
  if (
    long.length === 1 &&
    keys.length === 1 &&
    row.images.length === 1 &&
    trim(long[0]) &&
    trim(keys[0]) &&
    canonical(long[0]) !== canonical(keys[0])
  )
    notes.add("conflict");
  const titles = new Set(row.captions.map((x) => canonical(x.value)));
  for (const x of [...keys, ...long]) {
    if (!trim(x)) continue;
    if (placeholder(x)) notes.add("placeholder");
    if (titles.has(canonical(x))) notes.add("caption");
    if (fileLike(x)) notes.add("filename");
    if (/\\[A-Za-z@]+|\$|[{}]/u.test(x)) notes.add("markup");
  }
  return [...notes];
}
export function manuscript(files, chosen = "") {
  if (!files.length) throw problem("files");
  if (files.length > MAX_FILES) throw problem("large");
  let size = 0;
  const all = new Map();
  const roots = [];
  for (const file of files) {
    const path = resolve("", file.path);
    if (!path || all.has(path) || path.length > 1024) throw problem("duplicate");
    size += file.text.length;
    if (size > MAX_CHARS) throw problem("large");
    const data = tokens({ path, text: file.text });
    if (data.some((x) => x.type === "root" || (x.type === "begin" && x.env === "document")))
      roots.push(path);
    all.set(path, data);
  }
  const paths = [...all.keys()].sort();
  const candidates = roots.length ? roots : paths;
  const main = all.has(chosen)
    ? chosen
    : candidates.find((x) => /(?:^|\/)main\.tex$/iu.test(x)) || candidates[0];
  const root = dirname(main);
  const warnings = [],
    rows = [],
    stack = [];
  const used = new Set(),
    active = new Set();
  let appendix = false,
    done = false,
    panels = 0,
    ops = 0,
    bytes = 0,
    extras = 0,
    hits = 0;
  function warn(code, t) {
    if (warnings.length >= 250) {
      extras++;
      return;
    }
    warnings.push({ code, path: t?.path || main, line: t?.line || 1 });
  }
  if (!chosen && candidates.length > 1) warn("choose");
  function follow(t) {
    const names = new Set([resolve(root, t.value), resolve(dirname(t.path), t.value)]);
    const keys = new Set();
    if (t.value)
      for (const name of names)
        if (name) {
          for (const k of [name, name + ".tex"]) if (all.has(k)) keys.add(k);
        }
    if (!keys.size) {
      warn("unresolved", t);
      return;
    }
    if (keys.size > 1) {
      warn("ambiguous", t);
      return;
    }
    const next = [...keys][0];
    if (active.has(next)) {
      warn("cycle", t);
      return;
    }
    if (used.has(next)) warn("repeated", t);
    walk(next);
  }
  function walk(key) {
    if (active.size >= 64 || ++hits > 1200) throw problem("large");
    active.add(key);
    used.add(key);
    for (const t of all.get(key)) {
      if (done) break;
      bytes += (t.value?.length || 0) + (t.alt?.length || 0) + (t.short?.length || 0) + t.path.length;
      if (++ops > 90000 || bytes > MAX_CHARS * 3) throw problem("large");
      if (t.type === "input") {
        follow(t);
        continue;
      }
      if (t.type === "warn") {
        warn(t.code, t);
        continue;
      }
      if (t.type === "appendix") {
        appendix = true;
        continue;
      }
      if (t.env === "document") {
        if (t.type === "end") done = true;
        continue;
      }
      if (t.env?.startsWith("sub")) {
        panels += t.type === "begin" ? 1 : -1;
        if (panels < 0) {
          warn("syntax", t);
          panels = 0;
        }
        continue;
      }
      if (t.type === "begin") {
        if (stack.length) warn("nested", t);
        const row = {
          path: t.path,
          line: t.line,
          kind: t.env,
          appendix,
          table: t.env.includes("table"),
          images: [],
          descriptions: [],
          captions: [],
          labels: [],
        };
        if (rows.length >= MAX_ROWS) throw problem("large");
        rows.push(row);
        stack.push(row);
        continue;
      }
      const row = stack.at(-1);
      if (t.type === "end") {
        if (row?.kind !== t.env) warn("syntax", t);
        else stack.pop();
        continue;
      }
      if (!row) {
        if (t.type === "Description" || t.type === "img") warn("outside", t);
        continue;
      }
      const area = { img: "images", Description: "descriptions", caption: "captions", label: "labels" }[
        t.type
      ];
      if (area && (!panels || area === "images" || area === "descriptions")) {
        row[area].push(t);
        if (row[area].length > 100) throw problem("large");
      }
    }
    active.delete(key);
  }
  walk(main);
  for (const x of stack) warn("unclosed", x);
  if (panels) warn("syntax");
  for (const row of rows) row.notes = itemNotes(row);
  return { main, paths, roots, used: used.size, rows, warnings, extras };
}
