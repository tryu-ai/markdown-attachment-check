#!/usr/bin/env node
// Use Node 22.14+ with the dependency lock in ../paper/build. Read-only, local files.
import { stat, readFile } from "node:fs/promises";
import { inspect, checkFiles, budget, failure } from "./src/inspect.mjs";
import { inventory, status } from "./src/compare.mjs";
async function run() {
  const args = process.argv.slice(2);
  let source = null,
    strict = false,
    flags = true;
  const outputs = [];
  while (args.length) {
    const item = args.shift();
    if (flags && item === "--") {
      flags = false;
      continue;
    }
    if (flags && item === "--source" && !source && args[0] && !args[0].startsWith("-")) {
      source = args.shift();
      continue;
    }
    if (flags && item === "--strict" && !strict) {
      strict = true;
      continue;
    }
    if (flags && item.startsWith("-")) throw Error("usage");
    outputs.push(item);
  }
  if (!outputs.length) throw Error("usage");
  const files = source ? [source, ...outputs] : outputs;
  if (new Set(files).size !== files.length) throw Error("duplicate");
  const inputs = await Promise.all(files.map((f) => stat(f)));
  if (inputs.some((x) => !x.isFile())) throw Error("file");
  const code = checkFiles(inputs.map((x) => x.size));
  if (code) throw Error(code);
  const api = await import("../paper/build/node_modules/pdfjs-dist/legacy/build/pdf.mjs").catch(() => {
    throw Error("install");
  });
  if (api.version !== "6.5.438") throw Error("install");
  const used = budget(),
    scans = [];
  for (const file of files) {
    try {
      scans.push(await inspect(api, new Uint8Array(await readFile(file)), used));
    } catch {
      scans.push(failure("file"));
    }
  }
  const report = inventory(scans, !!source);
  console.log(JSON.stringify(report, null, 2));
  const result = status(report);
  return strict || result === 2 ? result : 0;
}
try {
  process.exitCode = await run();
} catch (e) {
  const msg = ["usage", "duplicate", "files", "size", "file", "choose", "install"].includes(e.message)
    ? e.message
    : "input";
  console.error(
    msg === "install"
      ? "Install locked dependencies with npm ci --ignore-scripts in ../paper/build."
      : "Check inputs · " + msg,
  );
  console.error("node audit.mjs [--strict] [--source original.pdf] one.pdf two.pdf");
  process.exitCode = 2;
}
