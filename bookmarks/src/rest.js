// SPDX-License-Identifier: Apache-2.0
"use strict";
const BringTheRest = (() => {
  const limits = {
    bytes: 32 * 1024 * 1024,
    lines: 240000,
    links: 50000,
    depth: 48,
    path: 4096,
    title: 4096,
    url: 16384,
    line: 3 * 1024 * 1024,
  };
  const fail = (kind, line = 0) => {
    throw Object.assign(new Error(kind), { kind, line });
  };
  const controls = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u;
  const bytes = (value) => new TextEncoder().encode(value).length;
  const entities = { amp: "&", lt: "<", gt: ">", apos: "'", quot: '"', nbsp: "\u00a0" };
  function decode(s) {
    return s.replace(/&(#x[0-9A-Fa-f]{1,7}|#[0-9]{1,8}|amp|lt|gt|quot|apos|nbsp);/gi, (raw, code) => {
      if (code[0] !== "#") return entities[code.toLowerCase()] ?? raw;
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff)
        ? String.fromCodePoint(n)
        : "\ufffd";
    });
  }
  function escape(s) {
    return s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function asWeb(text) {
    const raw = text.trim();
    if (
      !raw ||
      raw.length > limits.url ||
      controls.test(raw) ||
      raw.includes("\ufffd") ||
      /[\s\\<>"]/u.test(raw)
    )
      return { error: "syntax" };
    if (!/^https?:\/\//i.test(raw)) return { error: "scheme" };
    if (!/^https?:\/\/[^/?#]/i.test(raw) || /^https?:\/\/[^/?#]*@/i.test(raw))
      return { error: "private" };
    try {
      const parsed = new URL(raw);
      if (parsed.username || parsed.password || !parsed.hostname) return { error: "private" };
      const key = parsed.href;
      if (key.length > limits.url) return { error: "syntax" };
      return { raw, key, host: parsed.hostname };
    } catch {
      return { error: "syntax" };
    }
  }

  // Parse the line-oriented interchange format as text. Never create HTML nodes from input.
  function parse(input, { allowEmptyBook = false } = {}) {
    if (typeof input !== "string") fail("type");
    if (input.length > limits.bytes || bytes(input) > limits.bytes) fail("large");
    if (!input.trim()) fail("empty");
    const rows = input.replace(/^\uFEFF/, "").split(/\r\n?|\n/);
    if (rows.length > limits.lines) fail("large");
    const format =
      /^\s*<!doctype\s+netscape-bookmark-file-1\s*>/i.test(input) || /^\s*<dl(?:\s[^>]*)?>/im.test(input)
        ? "html"
        : "text";
    const items = [],
      skipped = { scheme: 0, private: 0, syntax: 0, layout: 0, prose: 0 };
    const samples = [];
    let line = 0,
      weight = 0,
      path = [],
      pending = null,
      depth = 0,
      fence = null,
      roots = 0;
    const ignore = (type) => {
      skipped[type]++;
      if (samples.length < 16) samples.push({ line, type });
    };
    function add(href, title) {
      const x = asWeb(href);
      if (x.error) {
        ignore(x.error);
        return;
      }
      const name = title.trim() || x.host;
      if (
        name.length > limits.title ||
        controls.test(name) ||
        name.includes("\ufffd") ||
        /[\t\r\n]/.test(name)
      ) {
        ignore("syntax");
        return;
      }
      const parts = path.map((p) => p.label);
      const dir = parts.join("/").length;
      weight += x.key.length + dir + name.length;
      if (dir > limits.path || weight > 48 * 1024 * 1024 || items.length >= limits.links)
        fail("large", line);
      const loc = JSON.stringify(parts);
      items.push({ ...x, title: name, folders: parts, loc, line, id: items.length });
    }
    function label(text) {
      const value = text.trim();
      if (
        !value ||
        value.length > limits.title ||
        controls.test(value) ||
        value.includes("\ufffd") ||
        /[\t\r\n]/.test(value)
      )
        fail("folder", line);
      return value;
    }
    function parseHTML(s) {
      if (/^<DL(?:\s[^>]*)?>(?:\s*<p>)?\s*$/i.test(s)) {
        if (depth === 0 && (pending !== null || ++roots > 1)) fail("folder", line);
        if (depth > 0) {
          if (pending === null) fail("folder", line);
          path.push({ label: pending });
          pending = null;
        }
        if (++depth > limits.depth + 1) fail("depth", line);
        return;
      }
      if (/^<\/DL>(?:\s*<p>)?\s*$/i.test(s)) {
        if (!depth || pending !== null) fail("folder", line);
        depth--;
        if (depth) path.pop();
        return;
      }
      const folder = /^(?:<DT>\s*)?<H3(?:\s[^>]*)?>([^<]*)<\/H3>\s*(?:<\/DT>)?$/i.exec(s);
      if (folder) {
        if (!depth || pending !== null) fail("folder", line);
        pending = label(decode(folder[1]));
        return;
      }
      const a = /^(?:<DT>\s*)?<A\s+([^>]*)>([^<]*)<\/A>\s*(?:<\/DT>)?$/i.exec(s);
      if (a) {
        if (!depth || pending !== null) fail("folder", line);
        const href = readHref(a[1]);
        if (href === null) {
          ignore("syntax");
          return;
        }
        add(decode(href), decode(a[2]));
        return;
      }
      if (/^(?:<DT>\s*)?<HR(?:\s[^>]*)?>(?:<\/DT>)?$/i.test(s)) return;
      if (/^(?:<DT>\s*)?(?:<A\b|<H3\b|<\/?DL\b)|<A\s+[^>]*\bHREF\s*=/i.test(s)) {
        ignore("syntax");
        return;
      }
      if (depth && !/^<p>$/i.test(s)) ignore("layout");
    }
    function parseText(s) {
      if (fence) {
        if (s.length >= fence.length && s[0] === fence[0] && s.split("").every((ch) => ch === fence[0]))
          fence = null;
        return;
      }
      const open = /^([`]{3,}|~{3,})/.exec(s);
      if (open) {
        fence = open[1];
        ignore("prose");
        return;
      }
      const h = /^(#{1,6})\s+(.+)$/.exec(s);
      if (h) {
        const level = h[1].length;
        while (path.length && path[path.length - 1].level >= level) path.pop();
        path.push({ level, label: label(h[2].replace(/\s+#+\s*$/, "")) });
        if (/https?:\/\//i.test(h[2])) ignore("prose");
        return;
      }
      const token = s.replace(/^(?:[-+*]|\d{1,9}[.)])\s+/, "");
      const web = /^<([^<>\s]+)>$/.exec(token);
      if (web) {
        add(web[1], "");
        return;
      }
      const link = /^\[([^\[\]]*)\]\((.+)\)$/.exec(token);
      if (link) {
        let url = link[2],
          parens = 0;
        if (url.startsWith("<") && url.endsWith(">")) url = url.slice(1, -1);
        else {
          for (const c of url) {
            if (c === "(") parens++;
            if (c === ")" && --parens < 0) break;
          }
          if (parens !== 0) {
            ignore("syntax");
            return;
          }
        }
        add(decode(url), decode(link[1]));
        return;
      }
      if (/^[a-z][a-z+.-]*:/i.test(token)) {
        add(token, "");
        return;
      }
      ignore(/https?:|href\s*=|\]\(/i.test(s) ? "syntax" : "prose");
    }
    for (let i = 0; i < rows.length; i++) {
      line = i + 1;
      if (rows[i].length > limits.line) fail("large", line);
      const s = rows[i].trim();
      if (s) (format === "html" ? parseHTML : parseText)(s);
    }
    if (depth || pending !== null) fail("folder", line);
    const omitted = Object.values(skipped).reduce((s, v) => s + v, 0);
    if (!items.length && !(allowEmptyBook && roots === 1 && format === "html" && !omitted)) fail("none");
    return { format, items, skipped, samples, omitted };
  }
  // Read quoted attributes one at a time, so a title containing 'href=' never becomes a link.
  function readHref(str) {
    const attr = /\s*([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/y;
    let pos = 0,
      url = null;
    str = str.trimEnd();
    while (pos < str.length) {
      attr.lastIndex = pos;
      const m = attr.exec(str);
      if (!m || m.index !== pos || (pos > 0 && !/\s/.test(str[pos]))) return null;
      if (m[1].toLowerCase() === "href") {
        if (url !== null || (!m[2] && !m[3])) return null;
        url = m[2] ?? m[3];
      }
      pos = attr.lastIndex;
    }
    return url;
  }

  function compare(a, b) {
    // Maximum address coverage with one slot per occurrence. Reserve exact details first.
    const partner = new Int32Array(a.items.length).fill(-1),
      used = new Uint8Array(b.items.length);
    function pair(key) {
      const buckets = new Map();
      for (let j = b.items.length - 1; j >= 0; j--) {
        if (used[j]) continue;
        const k = key(b.items[j]);
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(j);
      }
      for (let i = 0; i < a.items.length; i++) {
        if (partner[i] !== -1) continue;
        const q = buckets.get(key(a.items[i]));
        if (!q?.length) continue;
        const j = q.pop();
        used[j] = 1;
        partner[i] = j;
      }
    }
    pair((x) => x.key + "\x00" + x.loc + "\x00" + x.title);
    pair((x) => x.key + "\x00" + x.loc);
    pair((x) => x.key + "\x00" + x.title);
    pair((x) => x.key);
    const present = new Set(b.items.map((x) => x.key));
    const result = { missing: [], extra: [], changed: [], same: [] };
    let short = 0,
      moved = 0,
      renamed = 0,
      rewritten = 0;
    for (const x of a.items) {
      const y = b.items[partner[x.id]];
      if (!y) {
        const fewer = present.has(x.key);
        short += Number(fewer);
        result.missing.push({ x, fewer });
        continue;
      }
      const where = x.loc !== y.loc,
        what = x.title !== y.title,
        raw = x.raw !== y.raw;
      moved += Number(where);
      renamed += Number(what);
      rewritten += Number(raw);
      result[where || what || raw ? "changed" : "same"].push({ x, y, where, what, raw });
    }
    for (const y of b.items) if (!used[y.id]) result.extra.push({ y });
    result.counts = {
      source: a.items.length,
      arrival: b.items.length,
      covered: a.items.length - result.missing.length,
      missing: result.missing.length,
      fewer: short,
      absent: result.missing.length - short,
      extra: result.extra.length,
      changed: result.changed.length,
      moved,
      renamed,
      rewritten,
      omittedSource: a.omitted,
      omittedArrival: b.omitted,
    };
    return result;
  }
  function write(items) {
    if (!items.length) fail("select");
    const header = [
      "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
      '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
      "<TITLE>Bookmarks</TITLE>",
      "<H1>Bookmarks</H1>",
      "<DL><p>",
    ];
    let total = header.join("\n").length + 1;
    function append(s) {
      total += bytes(s) + 1;
      if (total > limits.bytes || header.length >= limits.lines - 1) fail("output");
      header.push(s);
    }
    let before = [];
    for (const item of items) {
      const { raw, title, folders } = item;
      if (
        asWeb(raw).key !== item.key ||
        !item.key ||
        !Array.isArray(folders) ||
        folders.length > limits.depth
      )
        fail("syntax");
      let common = 0;
      while (common < before.length && common < folders.length && before[common] === folders[common])
        common++;
      for (let j = before.length; j > common; j--) append("</DL><p>");
      for (const name of folders.slice(common)) {
        append("<DT><H3>" + escape(name) + "</H3>");
        append("<DL><p>");
      }
      append('<DT><A HREF="' + escape(raw) + '">' + escape(title) + "</A>");
      before = folders;
    }
    for (let i = 0; i <= before.length; i++) append("</DL><p>");
    const text = header.join("\n") + "\n";
    const check = parse(text);
    if (
      check.omitted ||
      check.items.length !== items.length ||
      check.items.some(
        (x, i) => x.raw !== items[i].raw || x.loc !== items[i].loc || x.title !== items[i].title,
      )
    )
      fail("roundtrip");
    return text;
  }
  return Object.freeze({ parse, compare, write, limits });
})();
if (typeof module !== "undefined" && module.exports) module.exports = BringTheRest;
