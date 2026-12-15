import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import * as api from "../../paper/build/node_modules/pdfjs-dist/legacy/build/pdf.mjs";
import { inspect, budget, checkFiles, failure, LIMIT } from "../src/inspect.mjs";
import { inventory, status, displayLabel } from "../src/compare.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const read = async (file) => new Uint8Array(await readFile(file));
const sample = (name) => read(join(root, "demo", name + ".pdf"));
const load = async (name) => inspect(api, await sample(name), budget());
const batch = async (items, base = true) => inventory(await Promise.all(items.map(load)), base);
const ledger = JSON.parse(await readFile(join(root, "study/results.json"), "utf8"));
test("shipped PDF examples match their digests and two independent comparisons", async () => {
  assert.equal(api.version, "6.5.438");
  for (const line of (await readFile(join(root, "study/outputs.sha256"), "utf8")).trim().split("\n")) {
    const [expected, key] = line.split("  ");
    assert.equal(
      createHash("sha256")
        .update(await read(join(root, key)))
        .digest("hex"),
      expected,
    );
  }
  for (const key of ["catalog", "page", "mixed", "dual", "none"]) {
    const doc = await load(key);
    assert.equal(doc.pages, 2);
    assert.deepEqual(doc.issues, []);
    for (const r of doc.refs) assert.equal(r.hash, ledger.payloads[r.name]);
    assert.equal(doc.refs.length, { catalog: 2, page: 2, mixed: 3, dual: 4, none: 0 }[key]);
  }
  const copy = await batch(["catalog", "copy-1", "copy-2"]);
  assert.deepEqual(copy.summary.repeated, [1, 2]);
  assert.equal(copy.summary.extraCopies, 2);
  assert.deepEqual(copy.summary.absent, []);
  assert.equal(status(copy), 1);
  const drop = await batch(["catalog", "drop-1", "drop-2"]);
  assert.deepEqual(drop.summary.absent, [1, 2]);
  assert.equal(status(drop), 1);
  const pin = await batch(["page", "pin-1", "pin-2"]);
  assert.deepEqual(pin.summary.absent, []);
  assert.equal(status(pin), 0);
  assert.deepEqual(
    pin.items.map((g) => g.files),
    [[1], [2]],
  );
  assert.equal(pin.files[2].refs[0].page, 1);
  const plain = await batch(["none"], false);
  assert.equal(plain.summary.absent, null);
  const dual = await batch(["dual"], false);
  assert.equal(dual.summary.unique, 2);
  assert.equal(dual.summary.references, 4);
  assert.equal(status(dual), 0);
});
test("digest identity survives a rename and distinguishes different content with an identical filename", async () => {
  const r = await batch(["first", "renamed", "edited"]);
  assert.equal(r.items.length, 2);
  assert.equal(r.summary.repeated.length, 0);
  assert.deepEqual(r.summary.sameName, [{ alias: 1, ids: [1, 2] }]);
  assert.deepEqual(r.summary.multipleNames, [1]);
  assert.deepEqual(r.summary.added, [2]);
  assert.deepEqual(r.summary.absent, []);
  assert.ok(!/fern|alias\.txt|poppy|[a-f0-9]{64}/.test(JSON.stringify(r)));
  assert.equal(displayLabel("a\u202egpj\0"), "a·gpj·");
  assert.equal(Array.from(displayLabel("x".repeat(300))).length, 77);
});
test("zero bytes, malformed files and an explicit example outside the reader's scope", async () => {
  const z = await batch(["empty", "empty"], false);
  assert.deepEqual(z.summary.partial, [1, 2]);
  assert.equal(z.summary.unique, 0);
  assert.equal(z.files[0].refs[0].bytes, 0);
  assert.equal(status(z), 2);
  const af = await batch(["associated"], false);
  assert.equal(af.summary.references, 0, "AF alone is outside this check");
  const bad = await inspect(api, new TextEncoder().encode("no PDF"), budget());
  assert.ok(bad.issues.length > 0);
  assert.equal(status(inventory([bad, failure("locked")])), 2);
});
test("limits, exact decoded size, unreadable and duplicate page refs", async () => {
  assert.equal(checkFiles([]), "choose");
  assert.equal(checkFiles([LIMIT.one + 1]), "size");
  assert.equal(checkFiles([1, 2, 3]), "");
  assert.equal(checkFiles(Array(4).fill(LIMIT.one)), "size");
  assert.equal(checkFiles(Array(61).fill(1)), "files");
  const s = await sample("page");
  const d = await inspect(api, s, { ...budget(), pages: LIMIT.pages - 1 });
  assert.equal(d.checked, 1);
  assert.deepEqual(d.issues, ["limit"]);
  const f = await inspect(api, await sample("dual"), { ...budget(), refs: LIMIT.refs - 1 });
  assert.equal(f.refs.length, 1);
  assert.deepEqual(f.issues, ["limit"]);
  const g = await inspect(api, await sample("catalog"), { ...budget(), decoded: LIMIT.decoded - 56 });
  assert.ok(g.refs[0].hash);
  assert.equal(g.refs[1].hash, null);
  assert.deepEqual(g.issues, ["limit"]);
  const fake = {
    AnnotationType: { FILEATTACHMENT: 17 },
    getDocument() {
      return {
        promise: Promise.resolve({
          numPages: 1,
          getAttachments: async () => new Map([["z", { filename: "a" }]]),
          getAttachmentContent: async () => null,
          getPage: async () => ({ getAnnotations: async () => [], cleanup() {} }),
        }),
        destroy: async () => {},
      };
    },
  };
  const q = await inspect(fake, new Uint8Array(10), budget());
  assert.deepEqual(q.issues, ["content"]);
  assert.equal(q.refs[0].hash, null);
});
test("the CLI gives review and partial states different exit statuses without including file names", () => {
  const cli = (args) =>
    spawnSync(process.execPath, ["audit.mjs", ...args], { cwd: root, encoding: "utf8" });
  assert.equal(cli(["--strict", "demo/pin-1.pdf", "demo/pin-2.pdf"]).status, 0);
  const c = cli(["--strict", "--source", "demo/catalog.pdf", "demo/copy-1.pdf", "demo/copy-2.pdf"]);
  assert.equal(c.status, 1);
  assert.deepEqual(JSON.parse(c.stdout).summary.repeated, [1, 2]);
  assert.equal(cli(["demo/empty.pdf"]).status, 2);
  const missing = cli(["not-a-real-private-file.pdf"]);
  assert.equal(missing.status, 2);
  assert.ok(!missing.stderr.includes("private-file"));
  assert.equal(cli(["demo/first.pdf", "demo/first.pdf"]).status, 2);
});
if (process.env.SPLIT_COMPARE) {
  test("PDF.js browser engine API cross-check of all 100 regenerated outputs", async () => {
    let n = 0;
    for (const [method, rows] of Object.entries(ledger.runs))
      for (const r of rows) {
        const data = await read(join(process.env.SPLIT_COMPARE, method, r.case, r.page + ".pdf"));
        const info = await inspect(api, data, budget());
        const label = method + " " + r.case + " " + r.page;
        assert.equal(info.pages, 1, label);
        assert.deepEqual(
          info.refs
            .filter((x) => !x.page)
            .map((x) => x.name)
            .sort(),
          r.document,
          label,
        );
        assert.deepEqual(
          info.refs
            .filter((x) => x.page)
            .map((x) => x.name)
            .sort(),
          r.pins,
          label,
        );
        assert.deepEqual(
          info.refs
            .filter((x) => !x.hash)
            .map((x) => x.name)
            .sort(),
          r.unreadable,
          label,
        );
        for (const x of info.refs.filter((x) => x.hash))
          assert.equal(x.hash, ledger.payloads[x.name], label);
        n++;
      }
    assert.equal(n, 100);
  });
}
