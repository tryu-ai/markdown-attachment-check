// From this folder after npm ci --ignore-scripts in ../paper/build.
import { build } from "../paper/build/node_modules/esbuild/lib/main.js";
import { gzipSync, crc32 } from "node:zlib";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";
const root = fileURLToPath(new URL(".", import.meta.url));
const absolute = (f) => path.join(root, f),
  bytes = (f) => readFile(absolute(f)),
  read = async (f) => (await bytes(f)).toString(),
  json = async (f) => JSON.parse(await read(f));
const esc = (v) =>
  v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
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
    assert(/^[a-z0-9-]+\.(?:tex|pdf)$/u.test(name));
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

const packagePath = "../paper/build/node_modules/pdfjs-dist/";
const notice = await read("NOTICE");
const license = await read("../paper/build/PDFjs-LICENSE.txt");
const third = await read("../paper/build/THIRD_PARTY.txt");
assert.equal((await json(packagePath + "package.json")).version, "6.5.438");
assert.equal(await read(packagePath + "LICENSE"), license);
const header = (await read(packagePath + "build/pdf.mjs")).split("*/")[0] + "*/";
assert.ok(third.includes(header));
assert.ok((await read(packagePath + "build/pdf.worker.mjs")).startsWith(header));
const input = (await read("study/outputs.sha256")).trim().split("\n");
for (const line of input) {
  const [sha, name] = line.split("  ");
  assert.match(name, /^demo\/[a-z0-9-]+\.(pdf|png)$/);
  assert.equal(hash(await bytes(name)), sha, name);
}
const compile = async (name, extra = {}) => {
  const output = await build({
    absWorkingDir: root,
    entryPoints: ["src/" + name + ".mjs"],
    nodePaths: [absolute("../paper/build/node_modules")],
    write: false,
    platform: "browser",
    target: "es2022",
    bundle: true,
    format: "iife",
    minify: true,
    charset: "utf8",
    legalComments: "none",
    ...extra,
  });
  return output.outputFiles[0].text.trim();
};
const worker = await compile("worker", {
  define: { "import.meta.url": '""' },
  banner: { js: header + "\n// Bundled with the local What came along? reader and minified." },
});
const examples = {},
  archives = {};
for (const route of ["copy", "drop", "pin"]) {
  const from = route === "pin" ? "page" : "catalog";
  const files = {
    "original.pdf": await bytes("demo/" + from + ".pdf"),
    "fern.pdf": await bytes("demo/" + route + "-1.pdf"),
    "poppy.pdf": await bytes("demo/" + route + "-2.pdf"),
  };
  examples[route] = Object.entries(files).map(([n, b]) => [n, b64(b)]);
  archives[route] = b64(zip(files));
}
const titles = {
  en: "What came along? · Compare attachments after splitting a PDF",
  zh: "随页带走 · 检查拆分 PDF 后的附件去向",
};
const payload = { examples, archives, code: b64(gzipSync(Buffer.from(worker), { level: 9 })), titles };
const script = await compile("app", { define: { PAYLOAD: JSON.stringify(payload) } });
assert.ok(!/<\/script/i.test(script));
const style = (await read("src/style.css")).trim();
const policy =
  "default-src 'none'; script-src 'sha256-" +
  hash(script, "base64") +
  "'; worker-src blob:; child-src blob:; connect-src 'none'; style-src 'sha256-" +
  hash(style, "base64") +
  "'; img-src data:; object-src 'none'; base-uri 'none'; form-action 'none'";
const matrix = (await json("study/results.json")).runs;
const routes = {
  pdfjs: "PDF.js · extractPages",
  pdfseparate: "Poppler · pdfseparate",
  qpdfKeep: "qpdf · --pages .",
  pypdfRemove: "pypdf · remove_page",
  qpdfEmpty: "qpdf · --empty",
  qpdfSplit: "qpdf · --split-pages",
  pypdfAdd: "pypdf · add_page",
  pdfLib: "pdf-lib · copyPages",
  pdfbox: "PDFBox · split",
  pdfkit: "PDFKit · insert",
};
assert.deepEqual(Object.keys(matrix).sort(), Object.keys(routes).sort());
const flat = Object.values(matrix).flat();
assert.equal(flat.length, 100);
assert.equal(flat.filter((x) => x.case === "catalog" && x.bodyMatch).length, 18);
assert.equal(flat.filter((x) => x.case === "catalog" && x.bodyMatch && x.distinct === 2).length, 8);
assert.equal(flat.filter((x) => x.case === "catalog" && x.bodyMatch && !x.distinct).length, 10);
assert.equal(flat.filter((x) => x.textMatch && x.payloadsMatch).length, 100);
assert.equal(flat.filter((x) => x.popplerFailures && x.unreadable.length).length, 6);
const rows = Object.entries(routes)
  .map(([key, label]) => {
    const cells = ["catalog", "page", "mixed", "dual", "none"].map((c) => {
      const results = matrix[key].filter((r) => r.case === c);
      assert.equal(results.length, 2);
      const x = results[0];
      assert.equal(x.distinct, results[1].distinct);
      assert.equal(x.unreadable.length, results[1].unreadable.length);
      return (
        '<td data-n="' +
        x.distinct +
        '"' +
        (x.unreadable.length ? ' data-broken=""' : "") +
        ">" +
        x.distinct +
        (x.unreadable.length ? " *" : "") +
        "</td>"
      );
    });
    return '<tr><th scope="row">' + esc(label) + "</th>" + cells.join("") + "</tr>";
  })
  .join("");
const mark =
  '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="35" height="35" viewBox="0 0 36 36"><rect width="36" height="36" rx="10" fill="#103d33"/><path d="M9 7H22L27 12V29H9Z" fill="#fff7d9"/><path d="M22 7v6h5" fill="#df6240"/><path d="M13 24c-2-8 5-8 9-9 0 5-1 9-9 9Z" fill="#07674f"/></svg>';
const stack =
  '<svg width="35" height="32" aria-hidden="true" viewBox="0 0 38 32"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m3 10 16-7 16 7-16 7Z" fill="#c7ddcf"/><path d="m3 16 16 7 16-7M3 22l16 7 16-7"/></g></svg>';
const base = "https://tryu-ai.github.io/markdown-attachment-check/split/";
const page = await read("src/page.html");
const dataImg = async (j) => "data:image/png;base64," + b64(await bytes("demo/face-" + j + ".png"));
const fern = await dataImg(1),
  poppy = await dataImg(2);
for (const zh of [false, true]) {
  const lang = zh ? "zh" : "en",
    dir = zh ? "zh/" : "";
  const dict = {
    LANG: zh ? "zh-Hans" : "en",
    POLICY: policy,
    TITLE: titles[lang],
    DESCRIPTION: zh
      ? "本地核对拆分 PDF 后的附件。看原件的内容出现在哪些文件里，识别漏带、重复与同名差异。含十种拆页方法的对照。"
      : "Compare PDF attachments locally before sending the split pages. See repeated content, missing items and name changes across outputs. Try ten extraction recipes.",
    URL: base + dir,
    BASE: base,
    PREVIEW: base + "card-" + lang + ".png",
    ICON: "data:image/svg+xml;base64," + b64(Buffer.from(mark)),
    CSS: style,
    JS: script,
    MARK: mark,
    SWITCH: zh ? "English" : "中文",
    STACK: stack,
    FERN: fern,
    POPPY: poppy,
    ROWS: rows,
    LICENSE: esc(notice + "\n" + third + "\n" + license),
    PAPER: "https://tryu-ai.github.io/markdown-attachment-check/paper/" + dir,
  };
  const localized = page.replace(
    /⟪([^⟫|]+)\|([^⟪|]+)⟫/g,
    (_, en, cn) =>
      '<span data-en="' + esc(en) + '" data-zh="' + esc(cn) + '">' + esc(zh ? cn : en) + "</span>",
  );
  assert.ok(!localized.includes("⟫"));
  const result = localized.replace(/__([A-Z]+)__/g, (_, key) => {
    assert.ok(Object.hasOwn(dict, key), key);
    return dict[key];
  });
  await mkdir(absolute(dir), { recursive: true });
  await writeFile(absolute(dir + "index.html"), result);
  console.log(dir + "index.html", Buffer.byteLength(result), hash(result));
}
