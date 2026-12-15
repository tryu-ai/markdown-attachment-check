// Keep only the payload we need from the parser. Never generate or render HTML.
import { fromMarkdown } from "../third_party/parser.mjs";

const image = /\.(?:avif|apng|bmp|gif|heic|heif|ico|jpeg|jpg|jfif|jxl|png|svg|tif|tiff|webp)$/i;
const media =
  /\.(?:pdf|zip|rar|7z|epub|docx?|pptx?|xlsx?|csv|tsv|odt|ods|odp|rtf|txt|pages|mp[34]|m4[av]|mp[eg]{1,2}|mpga|m4p|mov|wav|aac|flac|og[agv]|opus|webm|weba|mkv|aiff|avi|wm[av]|amr|ma4|m4b|3gp|midi?|caf|vtt|srt|psd|ai|fig|excalidraw|canvas|drawio|stl|glb|obj|dwg)$/i;

export const isNote = (p) => /\.(?:md|markdown|mdown)$/i.test(p);
export const isAsset = (p) => image.test(p) || media.test(p);
export const isRemote = (p) => /^(?:[a-z][a-z\d+.\-]*:|[\\/]{2})/i.test(p);
export function localPath(raw, wiki) {
  if (isRemote(raw)) return { reason: "external" };
  if (/^[\\/]|[\0\r\n]/.test(raw)) return { reason: "nonrelative" };
  let literal = raw.split(wiki ? /#/ : /[?#]/, 1)[0];
  if (!literal) return { reason: "anchor" };
  if (wiki) return { path: literal };
  if (/%(?:2f|5c)/i.test(literal)) return { reason: "encoded-path" };
  try {
    const path = decodeURIComponent(literal);
    if (/\\|[\0\r\n]/.test(path) || isRemote(path)) return { reason: "nonrelative" };
    return { path };
  } catch {
    return { reason: "encoding" };
  }
}
function classify(raw, embed, wiki) {
  const x = localPath(raw, wiki);
  if (x.reason === "anchor") return null;
  const ext = x.path || raw.split(/[?#]/, 1)[0];
  let type;
  if (isNote(ext) || (wiki && !/\.[^/]+$/.test(ext))) type = "note";
  else if (isAsset(ext) || embed) type = "attachment";
  else return null;
  if (type === "note" && x.reason === "external") return null;
  if (x.path && type === "note" && !isNote(x.path)) x.path += ".md";
  return { ...x, type };
}

function contentStart(source) {
  if (!/^---[ \t]*\r?\n/.test(source)) return 0;
  const closing = /^(?:---|\.\.\.)[ \t]*\r?$/gm;
  closing.lastIndex = source.indexOf("\n") + 1;
  const m = closing.exec(source);
  return m ? Math.min(source.length, closing.lastIndex + 1) : 0;
}

function rowsIn(source) {
  const offsets = [0];
  for (let i = 0; i < source.length; i++) if (source.charCodeAt(i) === 10) offsets.push(i + 1);
  return (k) => {
    let lo = 0,
      hi = offsets.length;
    while (lo + 1 < hi) {
      const h = (lo + hi) >> 1;
      if (offsets[h] <= k) lo = h;
      else hi = h;
    }
    return lo + 1;
  };
}

export function parseNote(md) {
  const full = md.replace(/\r\n?/g, "\n");
  const offset = contentStart(full),
    source = full.slice(offset);
  const rows = rowsIn(full),
    lineAt = (k) => rows(k + offset),
    tree = fromMarkdown(source);
  const tokens = [],
    defs = new Map(),
    defBlocks = [],
    mentions = [],
    skipped = [];
  const stack = [tree];
  while (stack.length) {
    const t = stack.pop();
    const a = t.position.start.offset,
      b = t.position.end.offset;
    if (t.type === "definition") {
      if (!defs.has(t.identifier)) defs.set(t.identifier, t.url);
      defBlocks.push({ a, b, id: t.identifier });
      continue;
    }
    if (
      t.type === "image" ||
      t.type === "link" ||
      t.type === "imageReference" ||
      t.type === "linkReference"
    ) {
      tokens.push({
        a,
        b,
        id: t.identifier,
        url: t.url,
        embed: t.type.startsWith("image"),
        wiki: false,
      });
      // An image inside a Markdown link is a separate attachment. Keep only its inner slot.
      if (t.children?.some((y) => y.type === "image" || y.type === "imageReference")) {
        tokens.pop();
        for (let i = t.children.length - 1; i >= 0; i--) stack.push(t.children[i]);
      }
      continue;
    }
    if (t.type === "html") {
      if (/<(?:img|audio|source|embed|object|video|iframe)\b/i.test(t.value))
        skipped.push({ line: lineAt(a), reason: "html" });
      continue;
    }
    if (t.type === "text") {
      const raw = source.slice(a, b);
      const re = /(!?)\[\[([^\[\]\n]+)\]\]/g;
      for (const m of raw.matchAll(re)) {
        let back = 0;
        for (let i = m.index - 1; i >= 0 && raw[i] === "\\"; i--) back++;
        if (back % 2) continue;
        const dest = m[2].split("|", 1)[0].trim();
        if (dest)
          tokens.push({
            a: a + m.index,
            b: a + m.index + m[0].length,
            url: dest,
            embed: !!m[1],
            wiki: true,
          });
      }
      // A plain-text Markdown image often means an unescaped space or an incomplete target.
      if (/(?:^|[^\\])!\[[^\]\n]*\]\(/.test(raw) || /(?:^|[^\\])!\[\[[^\]\n]*$/.test(raw))
        skipped.push({ line: lineAt(a), reason: "syntax" });
      continue;
    }
    if (t.children) for (let i = t.children.length - 1; i >= 0; i--) stack.push(t.children[i]);
  }
  const used = new Set(),
    shapes = [];
  for (const t of tokens) {
    const url = t.url ?? defs.get(t.id);
    if (typeof url !== "string") continue;
    const x = classify(url, t.embed, t.wiki);
    if (!x) continue;
    const line = lineAt(t.a);
    if (x.path?.length > 2048) {
      skipped.push({ line, reason: "length" });
      continue;
    }
    mentions.push({ ...x, line, wiki: t.wiki, embed: t.embed });
    if (t.id) used.add(t.id);
    shapes.push({ a: t.a, b: t.b, word: x.type === "attachment" ? "A" : "N" });
  }
  for (const t of defBlocks) if (used.has(t.id)) shapes.push({ ...t, word: "D" });
  const pieces = [];
  let last = 0,
    letters = 0;
  for (const s of shapes.sort((u, v) => u.a - v.a)) {
    const part = source.slice(last, s.a);
    pieces.push(part, s.word);
    letters += part.replace(/\s/g, "").length;
    last = s.b;
  }
  pieces.push(source.slice(last));
  letters += source.slice(last).replace(/\s/g, "").length;
  return { mentions, shape: JSON.stringify(pieces), letters, skipped };
}
