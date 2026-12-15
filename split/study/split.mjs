// Each route reads the same trusted, generated, two-page sample.
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const req = createRequire(import.meta.url);
const [kind, src, folder, lib] = process.argv.slice(2);
const bytes = await readFile(src);
const save = (i, data) => writeFile(join(folder, String(i + 1) + ".pdf"), data, { flag: "wx" });
if (kind === "pdfjs") {
  const engine = await import(pathToFileURL(join(lib, "legacy", "build", "pdf.mjs")));
  assert.equal(engine.version, "6.5.438");
  const job = engine.getDocument({ data: new Uint8Array(bytes), verbosity: 0 });
  try {
    const source = await job.promise;
    assert.equal(source.numPages, 2);
    for (let i = 0; i < 2; i++) {
      const out = await source.extractPages([{ document: null, includePages: [i] }]);
      assert.ok(out instanceof Uint8Array);
      await save(i, out);
    }
  } finally {
    await job.destroy();
  }
} else {
  assert.equal(kind, "pdfLib");
  assert.equal(req(join(lib, "package.json")).version, "1.17.1");
  const { PDFDocument } = req(lib),
    original = await PDFDocument.load(bytes);
  for (let i = 0; i < 2; i++) {
    const out = await PDFDocument.create();
    const [page] = await out.copyPages(original, [i]);
    out.addPage(page);
    await save(i, await out.save());
  }
}
