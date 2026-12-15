// Run from the tooling directory after installing locked build dependencies.
import { build } from "esbuild";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const config = JSON.parse(fs.readFileSync("package-lock.json"));
const built = await build({
  stdin: {
    contents: 'export {fromMarkdown} from "mdast-util-from-markdown"',
    resolveDir: process.cwd(),
    loader: "js",
  },
  platform: "neutral",
  conditions: ["worker", "production"],
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2020",
  write: false,
  metafile: true,
});
const packages = [
  ...new Set(
    Object.keys(built.metafile.inputs)
      .filter((p) => p !== "<stdin>")
      .map((p) => {
        if (
          !p.startsWith("node_modules/") ||
          p.startsWith("node_modules/@") ||
          p.slice(13).includes("node_modules/")
        )
          throw new Error("Review dependency path");
        return p.split("/")[1];
      }),
  ),
].sort();
const texts = new Map();
for (const p of packages) {
  const dir = "node_modules/" + p;
  const m = config.packages[dir];
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json")));
  if (m.license !== "MIT" || pkg.license !== "MIT" || pkg.name !== p || m.version !== pkg.version)
    throw new Error(p);
  const exact = fs.readFileSync(path.join(dir, "license"), "utf8").trim();
  if (!texts.has(exact)) texts.set(exact, []);
  texts.get(exact).push("  " + p + " " + m.version);
}
const notices =
  Array.from(texts, ([text, names]) => names.join("\n") + "\n\n" + text).join("\n\n") + "\n";
if (packages.length !== 25 || texts.size !== 3) throw new Error("Review licenses first");
fs.mkdirSync("../third_party", { recursive: true });
fs.writeFileSync("../third_party/NOTICE.txt", notices);
fs.writeFileSync(
  "../third_party/parser.mjs",
  "/* MIT · see third_party/NOTICE.txt */\n" + built.outputFiles[0].text,
);
console.log(packages.length, "included packages,", texts.size, "distinct MIT notices");
