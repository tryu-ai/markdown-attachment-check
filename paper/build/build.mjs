// Run from a checkout after npm ci --ignore-scripts in this directory.
// Each output is a standalone page. No runtime dependencies over the network.
import { build } from "esbuild";
import { gzipSync, crc32 } from "node:zlib";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
import { page } from "../src/page.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const absolute = (f) => path.join(root, f);
const bytes = (f) => readFile(absolute(f));
const read = async (f) => (await bytes(f)).toString();
const json = async (f) => JSON.parse(await read(f));
const esc = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const hash = (data, format = "hex") => createHash("sha256").update(data).digest(format);
const b64 = (data) => data.toString("base64");
const zip = (entries) => {
  // Only small ASCII names from the fixed demo list. Stored, sorted and dated
  // identically on every run. Archives are embedded in the HTML to work offline.
  const small = (n) => {
    const v = Buffer.alloc(2);
    v.writeUInt16LE(n);
    return v;
  };
  const wide = (n) => {
    const v = Buffer.alloc(4);
    v.writeUInt32LE(n);
    return v;
  };
  const names = Object.keys(entries).sort(),
    local = [],
    central = [];
  let offset = 0;
  for (const name of names) {
    assert(/^[a-z]+\.(?:tex|pdf)$/u.test(name));
    const data = entries[name],
      label = Buffer.from(name);
    const common = Buffer.concat([
      small(20),
      small(0),
      small(0),
      small(0),
      small(33),
      wide(crc32(data)),
      wide(data.length),
      wide(data.length),
      small(label.length),
      small(0),
    ]);
    const chunk = Buffer.concat([wide(0x04034b50), common, label, data]);
    local.push(chunk);
    central.push(
      Buffer.concat([wide(0x02014b50), small(20), common, Buffer.alloc(10), wide(offset), label]),
    );
    offset += chunk.length;
  }
  const directory = Buffer.concat(central);
  return Buffer.concat([
    ...local,
    directory,
    wide(0x06054b50),
    wide(0),
    small(names.length),
    small(names.length),
    wide(directory.length),
    wide(offset),
    small(0),
  ]);
};

const study = await json("study/tags.json");
const tagged = study.results.find((r) => r.engine === "lualatex" && r.tagging);
const merge = await json("study/merge.json");
const docs = {},
  examples = {},
  arch = {},
  kit = {};
for (const name of [
  "clash",
  "both",
  "alt",
  "legacy",
  "bridge",
  "arch",
  "steps",
  "flat",
  "kept",
  "partial",
]) {
  const f = name + ".pdf",
    pdf = await bytes("demo/" + f);
  if (merge.inputs[name]) assert.equal(hash(pdf), merge.inputs[name]);
  docs[name] = b64(pdf);
  if (["arch", "steps"].includes(name)) {
    kit[f] = pdf;
    continue;
  }
  if (name === "partial")
    assert.equal(hash(pdf), "e313859a598606c95fa7d56cbc1c0ca0fece29fd2ae5513d83e1efa8a5a0f3ee");
  if (["flat", "kept", "partial"].includes(name)) continue;
  const tex = await bytes("demo/" + name + ".tex");
  arch[f] = pdf;
  arch[name + ".tex"] = tex;
  if (name === "bridge") continue;
  const row = tagged.rows.find((x) => x.case === name);
  assert.equal(hash(tex), row.source);
  examples[name] = { tex: tex.toString(), alt: row.figureAlt[0] };
}
for (const [name, run] of Object.entries(merge.runs)) {
  assert.equal(run.rows.length, 10);
  assert.equal(run.rows.filter((r) => r.sameMultiset).length, name === "PDFBox" ? 10 : 0);
  assert.equal(
    run.rows.filter((r) => r.samePixels.every(Boolean)).length,
    ["PDFKit", "pdfwrite"].includes(name) ? 0 : 10,
  );
}

const license = await read("build/PDFjs-LICENSE.txt");
const thirdParty = await read("build/THIRD_PARTY.txt");
const notice = await read("NOTICE");
const pkg = "build/node_modules/pdfjs-dist/";
assert.equal((await json(pkg + "package.json")).version, "6.5.438");
assert.equal(license, await read(pkg + "LICENSE"));
const header = (await read(pkg + "build/pdf.mjs")).split("*/")[0] + "*/";
assert(thirdParty.includes(header));
assert((await read(pkg + "build/pdf.worker.mjs")).startsWith(header));
const compile = async (name, extra = {}) => {
  const built = await build({
    absWorkingDir: root,
    entryPoints: ["src/" + name + ".mjs"],
    write: false,
    nodePaths: [absolute("build/node_modules")],
    platform: "browser",
    target: "es2022",
    bundle: true,
    format: "iife",
    minify: true,
    charset: "utf8",
    legalComments: "none",
    ...extra,
  });
  return built.outputFiles[0].text.trim();
};
const worker = await compile("worker", {
  define: { "import.meta.url": '""' },
  banner: { js: header + "\n// Combined with the Figure Text reader and minified." },
});
const payload = {
  docs,
  examples,
  cards: b64(zip(kit)),
  archive: b64(zip(arch)),
  code: b64(gzipSync(Buffer.from(worker), { level: 9 })),
};
const script = await compile("app", { define: { PAYLOAD: JSON.stringify(payload) } });
assert(!/<\/script/iu.test(script));
const style = (await read("src/print.css")).trim();
const policy =
  "default-src 'none'; script-src 'sha256-" +
  hash(script, "base64") +
  "'; worker-src blob:; child-src blob:; connect-src 'none'; style-src 'sha256-" +
  hash(style, "base64") +
  "'; img-src data:; object-src 'none'; base-uri 'none'; form-action 'none'";
for (const zh of [false, true]) {
  const base = "https://tryu-ai.github.io/markdown-attachment-check/paper/";
  const title = zh
    ? "图像描述复查 · 对比 PDF 合并、导出和 LaTeX 源稿"
    : "Figure Text · Compare PDF figure descriptions after export or merge";
  const description = zh
    ? "离线读出 PDF 的图像描述，对照合并前的各份文件或 LaTeX 源稿。用两张小卡测试你的合并工具。"
    : "Read PDF figure descriptions offline, check exported text against LaTeX or compare a merged PDF with its parts. Two tiny test cards included.";
  const html = [
    "<!doctype html>",
    '<html lang="' + (zh ? "zh-Hans" : "en") + '"><head><meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="' + policy + '">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="referrer" content="no-referrer">',
    "<title>" + title + "</title>",
    '<meta name="description" content="' + description + '">',
    '<meta property="og:title" content="' + title + '">',
    '<meta property="og:description" content="' + description + '">',
    '<meta property="og:image" content="' + base + (zh ? "preview-zh.png" : "preview.png") + '">',
    '<link rel="canonical" href="' + base + (zh ? "zh/" : "") + '">',
    '<link rel="alternate" hreflang="en" href="' + base + '">',
    '<link rel="alternate" hreflang="zh-Hans" href="' + base + 'zh/">',
    '<link rel="icon" href="data:,">',
    "<style>" + style + "</style></head>",
    "<body>",
    page(zh, esc(license), esc(notice + "\n" + thirdParty)),
    "<script>" + script + "</script></body></html>\n",
  ].join("\n");
  const f = zh ? "zh/index.html" : "index.html";
  await mkdir(path.dirname(absolute(f)), { recursive: true });
  await writeFile(absolute(f), html);
  console.log(f, Buffer.byteLength(html), hash(html));
}
