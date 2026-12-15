// Usage: node combine.cjs /path/to/node_modules/pdf-lib output.pdf a.pdf b.pdf
const fs = require("node:fs");
const path = require("node:path");
async function main([folder, target, ...parts]) {
  const dir = path.resolve(folder);
  if (require(path.join(dir, "package.json")).version !== "1.17.1") throw Error("Use pdf-lib 1.17.1");
  const { PDFDocument } = require(dir);
  const out = await PDFDocument.create();
  for (const input of parts) {
    const current = await PDFDocument.load(fs.readFileSync(input));
    const pages = await out.copyPages(current, current.getPageIndices());
    for (const p of pages) out.addPage(p);
  }
  fs.writeFileSync(target, await out.save(), { flag: "wx" });
}
main(process.argv.slice(2)).catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
