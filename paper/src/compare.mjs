import { canonical, fileLike, placeholder, plain } from "./tex.mjs";

// Compare the text only. Page indices and the order of floating figures may change.
function key(x) {
  return plain((x || "").normalize("NFC"));
}
function lookup(table, text, idx) {
  if (!text) return;
  if (!table.has(text)) table.set(text, new Set());
  table.get(text).add(idx);
}
function index(items, extract) {
  const map = new Map();
  items.forEach((x, i) => {
    for (const s of extract(x)) lookup(map, s, i);
  });
  return map;
}
function relations(own, other, k) {
  const here = own.get(k),
    there = other.get(k);
  if (!there?.size) return "unseen";
  if (there.size > 1 || here?.size > 1) return "shared";
  return "found";
}
function ids(others, k) {
  const arr = others.get(k);
  return arr ? [...arr].slice(0, 4) : [];
}
export function review(pdf, book, earlier) {
  const figures = pdf?.figures ?? [],
    rows = book?.rows ?? [];
  const atPDF = index(figures, (f) => [key(f.text)]);
  const atSource = index(rows, (r) =>
    [...r.images.map((x) => x.alt), ...r.descriptions.flatMap((d) => [d.short, d.value])].map(canonical),
  );
  const readable = !!pdf?.trees && !!figures.length;
  const findings = figures.map((f) => {
    const value = key(f.text);
    const notes = [];
    if (!value) notes.push("blankPdf");
    if (f.noChildren) notes.push("unlinked");
    if (fileLike(value)) notes.push("filename");
    if (placeholder(value)) notes.push("placeholder");
    if (atPDF.get(value)?.size > 1) notes.push("repeatText");
    const relation = book && value ? relations(atPDF, atSource, value) : "";
    if (relation === "unseen") notes.push("notInSource");
    return { ...f, notes, relation, source: ids(atSource, value) };
  });
  const source = rows.map((r) => {
    const notes = r.notes.slice();
    function check(v, warn) {
      const word = canonical(v);
      if (!word || !pdf || r.table || !readable) return null;
      const status = relations(atSource, atPDF, word);
      if (warn && status === "unseen") notes.push(warn);
      if (status === "shared") notes.push("notUnique");
      return { status, items: ids(atPDF, word) };
    }
    const long = r.descriptions.map((x) => check(x.value, "longNotSeen"));
    const short = r.descriptions.map((x) => check(x.short));
    const alt = r.images.map((x) => check(x.alt, "altNotSeen"));
    return { ...r, long, short, alt, notes: [...new Set(notes)] };
  });
  let diff = null;
  if (earlier && pdf) {
    const before = index(earlier.figures, (f) => [key(f.text)]);
    const terms = new Set([...before.keys(), ...atPDF.keys()]);
    const changed = [];
    let plus = 0,
      minus = 0,
      same = 0;
    for (const text of terms) {
      const n = before.get(text)?.size || 0,
        m = atPDF.get(text)?.size || 0;
      plus += Math.max(0, m - n);
      minus += Math.max(0, n - m);
      same += Math.min(m, n);
      if (m !== n)
        changed.push({
          text,
          from: n,
          to: m,
          old: ids(before, text).map((i) => ({
            part: earlier.figures[i].part,
            page: earlier.figures[i].page,
          })),
          now: ids(atPDF, text).map((i) => figures[i].page),
        });
    }
    diff = {
      changed,
      plus,
      minus,
      same,
      blankNow: figures.filter((x) => !key(x.text)).length,
      blankBefore: earlier.figures.filter((x) => !key(x.text)).length,
      comparable: pdf.trees > 0 && earlier.trees > 0 && !pdf.failed.length && !earlier.failed.length,
    };
  }
  return { findings, source, diff };
}

// Construct this record only from fixed fields. Never project paths or item text.
export function totals(result) {
  const { source, findings, diff } = result.review;
  const info = (p) =>
    p
      ? {
          pages: p.pages,
          parts: p.parts?.length || 1,
          pagesWithTree: p.trees,
          figureNodes: p.figures.length,
          withoutChildren: p.figures.filter((f) => f.noChildren).length,
          otherAlt: p.other,
          failedPages: p.failed.length,
        }
      : null;
  return {
    current: info(result.pdf),
    prior: info(result.earlier),
    blankFigureText: findings.filter((f) => f.notes.includes("blankPdf")).length,
    filenameLike: findings.filter((f) => f.notes.includes("filename")).length,
    source: result.book
      ? {
          visited: result.book.used,
          selected: result.book.paths.length,
          scanNotes: result.book.warnings.length + result.book.extras,
          figures: source.filter((x) => !x.table).length,
          tables: source.filter((x) => x.table).length,
          appendix: source.filter((x) => x.appendix).length,
          flagged: source.filter((x) => x.notes.length).length,
          longTextDiffersFromImageAlt: source.filter((x) => x.notes.includes("conflict")).length,
          longTextUnmatched: source.filter((x) => x.notes.includes("longNotSeen")).length,
        }
      : null,
    delta: diff
      ? { added: diff.plus, removed: diff.minus, retained: diff.same, treesInBoth: diff.comparable }
      : null,
  };
}
