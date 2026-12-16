// SPDX-License-Identifier: Apache-2.0
"use strict";
const H = BringTheRest;
let groups = null,
  chosen = null;
async function read(file, allowEmptyBook) {
  if (typeof file === "string") return H.parse(file, { allowEmptyBook });
  if (file.byteLength > H.limits.bytes) throw { kind: "large" };
  let content;
  try {
    content = new TextDecoder("utf-8", { fatal: true }).decode(file);
  } catch {
    throw { kind: "encoding" };
  }
  return H.parse(content, { allowEmptyBook });
}
function skips(doc, side) {
  if (!doc?.omitted) return null;
  return { side, total: doc.omitted, skipped: doc.skipped, samples: doc.samples };
}
self.onmessage = async (e) => {
  const m = e.data;
  let side = "";
  try {
    if (m.action === "open") {
      side = "A";
      const a = await read(m.a, false);
      side = "B";
      const b = m.b ? await read(m.b, true) : null;
      side = "";
      groups = b
        ? H.compare(a, b)
        : {
            missing: a.items.map((x) => ({ x })),
            counts: { source: a.items.length, omittedSource: a.omitted },
          };
      chosen = new Set(groups.missing.map((_, i) => i));
      const sizes = Object.fromEntries(
        ["missing", "extra", "changed", "same"].map((k) => [k, groups[k]?.length || 0]),
      );
      self.postMessage({
        action: "summary",
        counts: groups.counts,
        sizes,
        partial: [skips(a, "A"), skips(b, "B")].filter(Boolean),
        selected: chosen.size,
      });
      return;
    }
    if (!groups) throw { kind: "bad" };
    if (m.action === "save") {
      const rows = groups.missing.filter((_, i) => chosen.has(i)).map((k) => k.x);
      self.postMessage({ action: "file", text: H.write(rows), count: rows.length });
      return;
    }
    if (m.action === "all") chosen = m.want ? new Set(groups.missing.map((_, i) => i)) : new Set();
    if (m.action === "one") {
      if (m.want) chosen.add(m.index);
      else chosen.delete(m.index);
      self.postMessage({ action: "choice", selected: chosen.size });
      return;
    }
    const start = 12 * m.page;
    const rows = groups[m.tab].slice(start, start + 12).map((entry, i) => ({
      ...entry,
      index: start + i,
      chosen: m.tab === "missing" && chosen.has(start + i),
    }));
    self.postMessage({ action: "list", tab: m.tab, page: m.page, rows, selected: chosen.size });
  } catch (err) {
    self.postMessage({
      action: "error",
      side,
      kind: err.kind || "bad",
      line: err.line || 0,
      writing: m.action === "save",
    });
  }
};
