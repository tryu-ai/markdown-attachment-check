// Reports only assign temporary serial numbers in first-seen order.
// Raw file names and stable digests never enter the exported object.
export function inventory(scans, source = false) {
  if (scans.length <= +source) throw Error("choose");
  const groups = new Map(),
    names = new Map();
  const files = scans.map((doc, i) => {
    const key = source ? i : i + 1;
    const refs = doc.refs.map(({ page, hash, bytes, name }) => {
      let id = null,
        alias = null;
      if (name) {
        if (!names.has(name)) names.set(name, { n: names.size + 1, ids: new Set() });
        alias = names.get(name).n;
      }
      if (hash && bytes > 0) {
        if (!groups.has(hash))
          groups.set(hash, {
            id: groups.size + 1,
            bytes,
            files: new Set(),
            names: new Set(),
            source: false,
          });
        const g = groups.get(hash);
        id = g.id;
        if (key > 0) g.files.add(key);
        else g.source = true;
        if (alias) {
          g.names.add(alias);
          names.get(name).ids.add(id);
        }
      }
      return { id, alias, bytes, page };
    });
    return { key, pages: doc.pages, checked: doc.checked, refs, issues: [...doc.issues] };
  });
  const items = [...groups.values()].map((g) => ({
    id: g.id,
    bytes: g.bytes,
    source: g.source,
    files: [...g.files],
    names: [...g.names],
  }));
  const sameName = [...names.values()]
    .filter((g) => g.ids.size > 1)
    .map((g) => ({ alias: g.n, ids: [...g.ids] }));
  const repeated = items.filter((g) => g.files.length > 1);
  const outputs = files.filter((f) => f.key);
  const summary = {
    outputs: outputs.length,
    readable: outputs.filter((f) => !f.issues.length).length,
    partial: files.filter((f) => f.issues.length).map((f) => f.key),
    references: outputs.reduce((n, f) => n + f.refs.length, 0),
    withReferences: outputs.filter((f) => f.refs.length).length,
    unique: items.filter((g) => g.files.length).length,
    repeated: repeated.map((g) => g.id),
    extraCopies: repeated.reduce((n, g) => n + g.files.length - 1, 0),
    absent: source ? items.filter((g) => g.source && !g.files.length).map((g) => g.id) : null,
    added: source ? items.filter((g) => !g.source && g.files.length).map((g) => g.id) : null,
    multipleNames: items.filter((g) => g.names.length > 1).map((g) => g.id),
    sameName,
    unreadableReferences: outputs.reduce((n, f) => n + f.refs.filter((r) => !r.id).length, 0),
  };
  return { format: 1, source, summary, files, items };
}
export function status(report) {
  const s = report.summary;
  if (s.partial.length) return 2;
  if (
    s.repeated.length ||
    s.absent?.length ||
    s.added?.length ||
    s.sameName.length ||
    s.multipleNames.length
  )
    return 1;
  return 0;
}
export function displayLabel(raw) {
  // Display literal text, flatten controls and direction overrides. Keep the extension visible.
  const v = String(raw || "")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\u200b-\u200f\u061c\ufeff]/gu, "·");
  const a = Array.from(v);
  return a.length <= 80 ? v : a.slice(0, 53).join("") + "…" + a.slice(-23).join("");
}
