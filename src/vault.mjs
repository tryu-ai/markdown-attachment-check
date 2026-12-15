import { isNote, isAsset, parseNote } from "./links.mjs";

const MiB = 1024 * 1024;
export const LIMITS = Object.freeze({
  entries: 80000,
  path: 2048,
  note: 3 * MiB,
  notes: 128 * MiB,
  refs: 120000,
  asset: 128 * MiB,
  bytes: 12 * 1024 * MiB,
});
export const ignored = (p) =>
  p.split("/").some((x) => x.startsWith(".") || x === "node_modules" || x === "__MACOSX");
export const alphabet = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export function parts(p) {
  return p.slice(0, p.lastIndexOf("/") + 1);
}
export function leaf(p) {
  return p.slice(p.lastIndexOf("/") + 1);
}
function fold(p) {
  return p.normalize("NFC").toLowerCase();
}
function add(map, k, v) {
  if (!map.has(k)) map.set(k, []);
  map.get(k).push(v);
}
export function join(root, relative) {
  const stack = root ? root.split("/").filter(Boolean) : [];
  for (const part of relative.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!stack.length) return null;
      stack.pop();
    } else stack.push(part);
  }
  return stack.join("/");
}

export function inventory(entries) {
  if (entries.length > LIMITS.entries) throw new Error("tooManyFiles");
  const files = new Map(),
    names = new Map(),
    sizes = new Map(),
    folded = new Map(),
    markdown = [];
  let excluded = 0;
  for (const entry of entries) {
    const k = entry.path;
    if (
      typeof k !== "string" ||
      !k ||
      k.length > LIMITS.path ||
      /[\\\x00-\x1f]/.test(k) ||
      k.split("/").some((s) => !s || s === "." || s === "..") ||
      !Number.isSafeInteger(entry.size) ||
      entry.size < 0
    ) {
      excluded++;
      continue;
    }
    if (ignored(k)) {
      excluded++;
      continue;
    }
    if (files.has(k)) throw new Error("duplicatePath");
    files.set(k, entry);
    add(names, leaf(k), k);
    add(folded, fold(k), k);
    if (isNote(k)) markdown.push(k);
    else if (isAsset(k)) add(sizes, entry.size, k);
  }
  markdown.sort(alphabet);
  for (const ls of sizes.values()) ls.sort(alphabet);
  for (const ls of names.values()) ls.sort(alphabet);
  return { files, names, sizes, folded, markdown, excluded };
}

export function resolveLink(table, n, link) {
  const info = { n, line: link.line, type: link.type, wiki: link.wiki, embed: link.embed };
  // Ignore fragments for file checks. Never pass a remote URL to the UI.
  if (link.reason) return { ...info, reason: link.reason };
  const s = link.path;
  if (!s || s.endsWith("/") || s.includes("\\")) return { ...info, reason: "nonrelative" };
  const implicit = link.wiki && !/^\.\.?\//.test(s);
  const want = join(implicit ? "" : parts(n), s);
  if (!want) return { ...info, reason: "outside" };
  function yes(p) {
    return { ...info, p, size: table.files.get(p).size };
  }
  if (implicit) {
    const set = table.names.get(leaf(want)) || [];
    const options = want.includes("/") ? set.filter((p) => p === want || p.endsWith("/" + want)) : set;
    if (options.length === 1) return yes(options[0]);
    if (options.length > 1)
      return {
        ...info,
        want,
        reason: "ambiguous",
        options: options.slice(0, 3),
        howMany: options.length,
      };
  }
  if (table.files.has(want)) return yes(want);
  const alts = table.folded.get(fold(want));
  if (alts?.length)
    return { ...info, want, reason: "spelling", options: alts.slice(0, 3), howMany: alts.length };
  if (/%[\da-f]{2}/i.test(want)) {
    let relaxed;
    try {
      relaxed = decodeURIComponent(want);
    } catch {}
    if (relaxed && table.files.has(relaxed))
      return { ...info, want, reason: "twice", options: [relaxed], howMany: 1 };
  }
  if (!implicit && s !== want && table.files.has(s))
    return { ...info, want, reason: "root", options: [s], howMany: 1 };
  const hints = table.names.get(leaf(want));
  return hints?.length
    ? { ...info, want, reason: "name", options: hints.slice(0, 3), howMany: hints.length }
    : { ...info, want, reason: "missing" };
}

export async function sha(bytes) {
  const buffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}
const text = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
export function reasonOf(reason) {
  if (!reason) return "found";
  if (reason === "missing") return "gap";
  if (["name", "ambiguous", "root", "twice", "spelling"].includes(reason)) return "check";
  return "skipped";
}
export async function readVault(entries, { pair = false, progress = () => {} } = {}) {
  const t = inventory(entries),
    notes = new Map();
  const stats = {
    files: t.files.size,
    excluded: t.excluded,
    notes: t.markdown.length,
    read: 0,
    bytes: 0,
    attachments: 0,
    noteLinks: 0,
    resolved: 0,
    blocked: 0,
    ignored: 0,
    hashed: 0,
    hashedBytes: 0,
    unread: 0,
  };
  const flags = [];
  let volume = 0;
  for (const path of t.markdown) {
    const file = t.files.get(path);
    if (volume++ % 24 === 0) progress("reading", volume, t.markdown.length);
    let why, parsed;
    if (file.size > LIMITS.note || stats.bytes + file.size > LIMITS.notes) why = "tooBigNote";
    else {
      let source;
      try {
        const bytes = await file.read();
        if (bytes.byteLength !== file.size) throw new Error();
        stats.bytes += file.size;
        source = decoder.decode(bytes);
        if (source.includes("\0")) throw new Error();
      } catch {
        why = "unread";
      }
      if (!why) {
        try {
          parsed = parseNote(source);
        } catch {
          why = "unparsed";
        }
      }
    }
    if (why) {
      flags.push({ n: path, reason: why });
      stats.unread++;
      continue;
    }
    stats.read++;
    const { mentions, shape, letters, skipped } = parsed;
    stats.ignored += skipped.length;
    for (const x of skipped) flags.push({ ...x, n: path });
    const assets = [],
      links = [];
    if (stats.attachments + stats.noteLinks + mentions.length + flags.length > LIMITS.refs)
      throw new Error("tooManyLinks");
    for (const m of mentions) {
      const ref = resolveLink(t, path, m);
      if (m.type === "attachment") {
        assets.push(ref);
        stats.attachments++;
        if (ref.p) stats.resolved++;
        else if (reasonOf(ref.reason) === "skipped") stats.ignored++;
        else stats.blocked++;
      } else {
        links.push(ref);
        stats.noteLinks++;
      }
    }
    if (!assets.length && !links.length) continue;
    const key = pair && assets.length ? await sha(text.encode(shape)) : null;
    notes.set(path, { n: path, assets, links, key, letters });
  }
  return { t, notes, stats, flags };
}

export function digester(vault) {
  const cache = new Map(),
    { t, stats } = vault;
  return async function digest(p) {
    if (cache.has(p)) return cache.get(p);
    const f = t.files.get(p);
    let result;
    if (!f || !f.size) result = { reason: "empty" };
    else if (f.size > LIMITS.asset || stats.hashedBytes + f.size > LIMITS.bytes)
      result = { reason: "tooBigAsset" };
    else {
      try {
        const bytes = await f.read();
        if (bytes.byteLength !== f.size) throw new Error();
        result = { digest: await sha(bytes) };
        stats.hashedBytes += f.size;
        stats.hashed++;
      } catch {
        result = { reason: "unreadAsset" };
      }
    }
    cache.set(p, result);
    return result;
  };
}
