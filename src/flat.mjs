import { alphabet, digester, leaf } from "./vault.mjs";

// The forced minimum for one retained file per exact name. Multiple links to the
// same bytes each get a vote, even when they come from different directories.
export async function model(vault, tick = () => {}) {
  const buckets = new Map();
  const report = {
    resolved: 0,
    names: 0,
    repeated: 0,
    same: 0,
    skipped: 0,
    skippedRefs: 0,
    conflicts: 0,
    refsInConflicts: 0,
    minimum: 0,
  };
  for (const note of vault.notes.values())
    for (const a of note.assets) {
      if (!a.p) continue;
      report.resolved++;
      const name = leaf(a.p);
      if (!buckets.has(name)) buckets.set(name, new Map());
      const paths = buckets.get(name);
      if (!paths.has(a.p)) paths.set(a.p, { hits: 0, ref: a });
      paths.get(a.p).hits++;
    }
  report.names = buckets.size;
  const needs = [...buckets.values()].filter((g) => g.size > 1);
  report.repeated = needs.length;
  const total = needs.reduce((n, g) => n + g.size, 0);
  const lookup = digester(vault);
  const rows = [];
  let done = 0;
  for (const refs of needs) {
    const contents = new Map();
    let all = 0,
      problem = null;
    for (const [path, item] of refs) {
      if (!(done++ % 12)) tick("grouping", done, total);
      const result = await lookup(path);
      all += item.hits;
      if (!result.digest) {
        problem = { after: item.ref, reason: result.reason };
        continue;
      }
      if (!contents.has(result.digest))
        contents.set(result.digest, { ref: item.ref, count: 0, paths: 0 });
      const stat = contents.get(result.digest);
      stat.count += item.hits;
      stat.paths++;
    }
    if (problem) {
      report.skipped++;
      report.skippedRefs += all;
      rows.push({ state: "skipped", ...problem, references: all, files: refs.size });
      continue;
    }
    if (contents.size === 1) {
      report.same++;
      continue;
    }
    const variants = [...contents.values()].sort(
      (a, b) => b.count - a.count || alphabet(a.ref.p, b.ref.p),
    );
    const cost = all - variants[0].count;
    report.conflicts++;
    report.refsInConflicts += all;
    report.minimum += cost;
    rows.push({
      state: "collision",
      after: variants[0].ref,
      files: refs.size,
      minimum: cost,
      references: all,
      versions: contents.size,
      sample: variants
        .slice(0, 3)
        .map((v) => ({ p: v.ref.p, count: v.count, n: v.ref.n, line: v.ref.line })),
      paths: [...refs.keys()].sort(alphabet),
    });
  }
  return { report, rows };
}
