// No network access. Supply a downloaded working tree, one course at a time.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import assert from "node:assert/strict";
import { folder } from "../src/disk.mjs";
import { readVault, leaf, alphabet } from "../src/vault.mjs";
import { isNote } from "../src/links.mjs";
import { check, asRelative } from "../src/check.mjs";
const img = /\.(?:png|jpg|jpeg|svg|webp|avif|bmp|gif|heic|tif|tiff)$/i;
const skip = new Set(
  "vendor third-party third_party node_modules dependencies build dist out target venv cache __pycache__ _build _site".split(
    " ",
  ),
);
const H = (b) => createHash("sha256").update(b).digest("hex");
const language = (n) => (n.startsWith("translations/") ? n.split("/")[1] : "original");
const id = (x, split) => JSON.stringify([split ? language(x.n) : "", leaf(x.p)]);
const add = (m, key, v) => {
  if (!m.has(key)) m.set(key, []);
  m.get(key).push(v);
};
function winners(links, split, hashes) {
  const totals = new Map();
  for (const x of links) {
    const name = id(x, split),
      sha = hashes.get(x.p);
    assert.ok(sha);
    if (!totals.has(name)) totals.set(name, new Map());
    add(totals.get(name), sha, x.p);
  }
  const pick = new Map();
  let floor = 0,
    conflicts = 0,
    exposed = 0;
  for (const [name, c] of totals) {
    const sets = [...c.values()]
      .map((g) => g.sort(alphabet))
      .sort((a, b) => b.length - a.length || alphabet(a[0], b[0]));
    if (sets.length > 1) {
      conflicts++;
      exposed += sets.flat().length;
      floor += sets.slice(1).reduce((n, x) => n + x.length, 0);
    }
    pick.set(name, sets[0][0]);
  }
  return { floor, conflicts, exposed, choice: (x) => pick.get(id(x, split)) };
}
function byNote(refs) {
  const result = new Map();
  for (const x of refs) add(result, x.n, x);
  return result;
}
// Retain order and target bytes, use canonical text so a pair differs only by destinations.
function projected(grouped, assets, policy) {
  const data = [...assets];
  for (const [n, refs] of grouped) {
    const body =
      "# Local image references\n\n" +
      refs.map((x) => "![](" + asRelative(n, policy(x)) + ")").join("\n\n");
    const bytes = Buffer.from(body + "\n", "utf8");
    data.push({ path: n, size: bytes.length, read: async () => bytes });
  }
  return data;
}
export async function recount(entries, { runChecks = false } = {}) {
  const all = entries
    .filter(
      (f) =>
        f.path.split("/").every((k) => !skip.has(k.toLowerCase())) &&
        (/\.(?:md|markdown)$/i.test(f.path) || img.test(f.path)),
    )
    .map((f) => ({ ...f, path: f.path.normalize("NFC") }))
    .sort((a, b) => alphabet(a.path, b.path));
  const hashed = new Map(),
    names = new Map(),
    manifest = createHash("sha256");
  let volume = 0;
  for (const f of all) {
    const bytes = await f.read();
    assert.equal(bytes.byteLength, f.size);
    volume += f.size;
    const key = H(bytes);
    assert.ok(!hashed.has(f.path));
    hashed.set(f.path, key);
    manifest.update(JSON.stringify([f.path, key]) + "\n");
    if (!isNote(f.path)) add(names, leaf(f.path), f.path);
  }
  const v = await readVault(all);
  assert.equal(v.stats.read, v.stats.notes);
  assert.equal(v.stats.excluded, 0);
  const raw = [...v.notes.values()].flatMap((n) => n.assets.filter((a) => a.p));
  assert.ok(raw.every((a) => !a.wiki && img.test(a.p)));
  // Independent parsers can compare a digest of the multiset, including repeats.
  const referenceManifest = H(
    raw
      .map((r) => JSON.stringify([r.n, r.p]) + "\n")
      .sort(alphabet)
      .join(""),
  );
  const grouped = byNote(raw);
  const flat = winners(raw, false, hashed),
    byLang = winners(raw, true, hashed);
  const hit = raw.filter((x) => hashed.get(x.p) !== hashed.get(names.get(leaf(x.p))[0]));
  const unique = [...new Set(raw.map((x) => x.p))].sort(alphabet);
  const report = {
    files: all.length,
    volume,
    manifest: manifest.digest("hex"),
    referenceManifest,
    notes: v.stats.read,
    images: all.length - v.stats.read,
    notesWithMatches: grouped.size,
    matched: raw.length,
    uniqueImages: unique.length,
    repeatedReferencedNamesWithDifferentBytes: flat.conflicts,
    linksInConflictGroups: flat.exposed,
    onePerName: flat.floor,
    groups: new Set(raw.map((x) => language(x.n))).size,
    onePerNamePerGroup: byLang.floor,
    firstInTree: hit.length,
    notesAffectedByFirst: new Set(hit.map((x) => x.n)).size,
  };
  if (!runChecks) return report;
  const single = await check({ current: all });
  assert.equal(single.flat.minimum, flat.floor);
  assert.equal(single.flat.skipped, 0);
  const sources = unique.map((p) => v.t.files.get(p));
  // In both lossy trials all files still exist, so every wrong attachment can be recovered.
  const prior = projected(grouped, sources, (x) => x.p);
  const at = new Map(sources.map((s, i) => [s.path, "archived-images/item-" + i + "/" + leaf(s.path)]));
  const shifted = sources.map((f) => ({ ...f, path: at.get(f.path) }));
  const variants = [
    ["move", projected(grouped, shifted, (x) => at.get(x.p)), 0],
    ["onePerName", projected(grouped, sources, flat.choice), flat.floor],
    ["byTranslation", projected(grouped, sources, byLang.choice), byLang.floor],
  ];
  const checks = {};
  for (const [name, current, expected] of variants) {
    const r = await check({ current, prior });
    assert.equal(r.paired.checked, raw.length);
    assert.equal(r.counts.changed, expected);
    assert.equal(r.counts.same, raw.length - expected);
    assert.equal(r.paired.withCopy, expected);
    assert.equal(r.rows.length, raw.length);
    checks[name] = {
      same: r.counts.same,
      different: r.counts.changed,
      foundOriginal: r.paired.withCopy,
    };
  }
  return { ...report, checks };
}

const args = process.argv.slice(2);
if (args.length) {
  const flags = args.filter((x) => x.startsWith("--"));
  const apply = flags.includes("--check"),
    verify = flags.includes("--verify");
  const expected = verify ? JSON.parse(readFileSync(new URL("results.json", import.meta.url))) : [];
  for (const root of args.filter((x) => !x.startsWith("--"))) {
    const result = await recount((await folder(root)).data, { runChecks: apply });
    if (verify) {
      const hit = expected.find((r) => r.result.manifest === result.manifest);
      assert.ok(
        hit,
        "Input differs from the pinned corpus. Check the commit, filters and line endings.",
      );
      const original = { ...hit.result };
      if (!apply) delete original.checks;
      assert.deepEqual(result, original);
    }
    console.log(JSON.stringify({ folder: basename(root), result }));
  }
} else console.error("Usage: node study/recount.mjs [--check] [--verify] FOLDER ...");
