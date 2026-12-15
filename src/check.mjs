import { readVault, digester, reasonOf, parts, alphabet } from "./vault.mjs";

import { model } from "./flat.mjs";
export const groups = [
  "changed",
  "gap",
  "check",
  "collision",
  "unpaired",
  "skipped",
  "same",
  "recovered",
  "found",
];

function align(before, now) {
  const pairs = [],
    priorOnly = [],
    currentOnly = [];
  const paired = new Set(),
    claimed = new Set();
  const unusedA = new Map(),
    unusedB = new Map();
  const park = (map, value) => {
    if (value.letters < 12) return;
    map.set(value.key, map.has(value.key) ? null : value);
  };
  function use(a, b, method) {
    pairs.push({ a, b, method });
    paired.add(a.n);
    claimed.add(b.n);
  }
  for (const a of before.notes.values()) {
    if (!a.assets.length) continue;
    const b = now.notes.get(a.n);
    if (b?.key === a.key && a.assets.length === b.assets.length) use(a, b, "path");
    if (!now.t.files.has(a.n)) park(unusedA, a);
  }
  for (const b of now.notes.values()) {
    if (b.assets.length && !before.t.files.has(b.n)) park(unusedB, b);
  }
  for (const [key, a] of unusedA) {
    const b = unusedB.get(key);
    if (a && b && a.assets.length === b.assets.length) use(a, b, "moved");
  }
  for (const a of before.notes.values()) if (a.assets.length && !paired.has(a.n)) priorOnly.push(a);
  for (const b of now.notes.values()) if (b.assets.length && !claimed.has(b.n)) currentOnly.push(b);
  return { pairs, priorOnly, currentOnly };
}

// Match original bytes, never infer a repair from the filename.
async function findCopies(report, now, lookup, tick) {
  const wanted = new Map();
  for (const row of report.rows)
    if (row.original && row.before?.size) {
      const size = row.before.size;
      if (!wanted.has(size)) wanted.set(size, new Map());
      const digests = wanted.get(size);
      if (!digests.has(row.original)) digests.set(row.original, { copies: [], count: 0 });
    }
  const probed = new Set();
  let failed = 0,
    total = 0;
  for (const size of wanted.keys()) total += now.t.sizes.get(size)?.length || 0;
  const unavailable = new Set();
  for (const [size, keys] of wanted)
    for (const p of now.t.sizes.get(size) || []) {
      if (!(probed.size % 12)) tick("looking", probed.size + 1, total);
      const { digest } = await lookup(p);
      probed.add(p);
      if (!digest) {
        failed++;
        unavailable.add(size);
        continue;
      }
      if (!keys.has(digest)) continue;
      const link = keys.get(digest);
      if (link.copies.length < 3) link.copies.push(p);
      link.count++;
    }
  for (const row of report.rows)
    if (row.original) {
      if (unavailable.has(row.before.size)) row.searchPartial = true;
      const link = wanted.get(row.before.size)?.get(row.original);
      if (link?.count) {
        row.matches = link.count;
        row.copies = link.copies;
      }
    }
  report.search = { tested: probed.size, failed };
}

export function summary(report) {
  const { version, mode, before, current, counts, paired, search, flat } = report;
  return { version, mode, before, current, counts, paired, search, flat };
}
export function asRelative(n, p) {
  const a = parts(n).split("/").filter(Boolean),
    b = p.split("/");
  let common = 0;
  while (common < a.length && common < b.length - 1 && a[common] === b[common]) common++;
  return (
    "../".repeat(a.length - common) +
    b
      .slice(common)
      .map((x) =>
        encodeURIComponent(x).replace(
          /[!'()*]/g,
          (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
        ),
      )
      .join("/")
  );
}
export async function check({ current, prior, search = true }, progress = () => {}) {
  const pair = Array.isArray(prior);
  const now = await readVault(current, { pair, progress: (...x) => progress("current", ...x) });
  const before = pair
    ? await readVault(prior, { pair, progress: (...x) => progress("prior", ...x) })
    : null;
  const details = [];
  const counts = Object.fromEntries(groups.map((k) => [k, 0]));
  function record(state, after, old, extra = {}) {
    details.push({ state, after, before: old, ...extra });
    counts[state]++;
  }
  const report = {
    version: 1,
    mode: pair ? "compare" : "single",
    before: before?.stats,
    current: now.stats,
    rows: details,
    counts,
  };
  for (const f of now.flags) record("skipped", f);
  for (const f of before?.flags || []) record("skipped", null, f);
  for (const note of now.notes.values()) {
    for (const x of note.links) {
      if (x.reason) record(reasonOf(x.reason), x);
      else if (x.size === 0) record("check", x, null, { reason: "empty" });
    }
  }
  function standalone(x, onlyIssues) {
    if (x.reason) record(reasonOf(x.reason), x);
    else if (x.size === 0) record("check", x, null, { reason: "empty" });
    else if (!onlyIssues) record("found", x);
  }
  if (!pair) {
    for (const note of now.notes.values()) for (const x of note.assets) standalone(x, false);
    const flat = await model(now, (...x) => progress("current", ...x));
    report.flat = flat.report;
    for (const item of flat.rows) record(item.state, item.after, null, item);
  } else {
    const compareA = digester(before),
      compareB = digester(now);
    const { pairs, priorOnly, currentOnly } = align(before, now);
    const data = {
      notes: pairs.length,
      movedNotes: pairs.filter((x) => x.method === "moved").length,
      slots: 0,
      noBefore: currentOnly.length,
      noAfter: priorOnly.length,
      checked: 0,
      renamed: 0,
      withCopy: 0,
    };
    report.paired = data;
    const others = new Set();
    for (const a of priorOnly) {
      const b = now.notes.get(a.n);
      const matchedText = now.t.files.has(a.n);
      record(
        "unpaired",
        matchedText ? { n: a.n, links: b?.assets.length || 0 } : null,
        { n: a.n, links: a.assets.length },
        { reason: matchedText ? "text" : "oldOnly" },
      );
      others.add(a.n);
    }
    for (const b of currentOnly) {
      if (!others.has(b.n))
        record(
          "unpaired",
          { n: b.n, links: b.assets.length },
          before.t.files.has(b.n) ? { n: b.n, links: 0 } : null,
          { reason: before.t.files.has(b.n) ? "text" : "newOnly" },
        );
      for (const x of b.assets) standalone(x, true);
    }
    const total = pairs.reduce((v, p) => v + p.a.assets.length, 0);
    for (const { a, b, method } of pairs)
      for (let i = 0; i < a.assets.length; i++) {
        if (!(data.slots % 12)) progress("both", "comparing", data.slots + 1, total);
        data.slots++;
        const old = a.assets[i],
          cur = b.assets[i];
        const meta = { method };
        if (cur.reason || !cur.size) {
          const why = cur.reason || "empty";
          const kind = why === "empty" ? "check" : reasonOf(why);
          if (old.p && old.size && kind !== "skipped") {
            const hash = await compareA(old.p);
            if (hash.digest) meta.original = hash.digest;
            else meta.unavailable = hash.reason;
          }
          record(kind, cur, old, { ...meta, reason: why });
          continue;
        }
        if (!old.p || !old.size) {
          const reason = old.reason || "empty";
          record(reasonOf(reason) === "skipped" ? "skipped" : "recovered", cur, old, { method, reason });
          continue;
        }
        const prev = await compareA(old.p);
        if (!prev.digest) {
          record("skipped", cur, old, { method, reason: prev.reason });
          continue;
        }
        const next = await compareB(cur.p);
        if (!next.digest) {
          record("skipped", cur, old, { method, reason: next.reason });
          continue;
        }
        data.checked++;
        if (prev.digest === next.digest) {
          // The path may be different even when the bytes match
          if (old.p !== cur.p) data.renamed++;
          record("same", cur, old, { method });
        } else record("changed", cur, old, { method, original: prev.digest, observed: next.digest });
      }
    if (search) await findCopies(report, now, compareB, (...x) => progress("current", ...x));
    data.withCopy = details.filter((r) => r.matches).length;
  }
  details.sort(
    (x, y) =>
      groups.indexOf(x.state) - groups.indexOf(y.state) ||
      (y.minimum || 0) - (x.minimum || 0) ||
      alphabet((x.after || x.before).n, (y.after || y.before).n) ||
      ((x.after || x.before).line || 0) - ((y.after || y.before).line || 0),
  );
  return report;
}
