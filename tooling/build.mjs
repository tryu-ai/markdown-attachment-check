import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync as read, writeFileSync as write, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { page } from "./document.mjs";
import { guide } from "./guide.mjs";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
async function bundle(file, opts = {}) {
  const result = await build({
    entryPoints: [file],
    platform: "browser",
    bundle: true,
    minify: true,
    format: "iife",
    charset: "utf8",
    write: false,
    target: "es2022",
    legalComments: "none",
    ...opts,
  });
  return result.outputFiles[0].text.trim();
}
const worker = await bundle("src/worker.mjs");
const js = (await bundle("src/app.mjs", { define: { __WORKER__: JSON.stringify(worker) } })).replace(
  /<\/script/gi,
  "<\\/script",
);
const style = await bundle("src/main.css");
const notice = read("third_party/NOTICE.txt", "utf8")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;");
const hash = createHash("sha256").update(js).digest("base64");
mkdirSync("zh", { recursive: true });
for (const cn of [false, true]) {
  let text = page(cn);
  for (const [key, value] of [
    ["__HASH__", hash],
    ["__CSS__", style],
    ["__GUIDE__", guide(cn)],
    ["__LEGAL__", notice],
    ["__EXAMPLE__", read("example.zip").toString("base64")],
    ["__SCRIPT__", js],
  ]) {
    if (text.split(key).length !== 2) throw new Error("Template slot " + key);
    text = text.replace(key, () => value);
  }
  const dest = cn ? "zh/index.html" : "index.html";
  write(dest, text + "\n");
  console.log(dest, Buffer.byteLength(text) + 1);
}
