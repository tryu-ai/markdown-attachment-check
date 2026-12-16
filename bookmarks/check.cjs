#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
"use strict";
const fs = require("node:fs"),
  path = require("node:path");
const H = require("./src/rest.js");

function input(file, allowEmptyBook = false) {
  const stats = fs.statSync(file);
  if (!stats.isFile() || stats.size > H.limits.bytes) throw Error("limit");
  let data;
  try {
    data = new TextDecoder("utf-8", { fatal: true }).decode(fs.readFileSync(file));
  } catch {
    throw Error("encoding");
  }
  return H.parse(data, { allowEmptyBook });
}
function main(args) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(
      "node check.cjs SOURCE ARRIVAL [--save-missing NEW.html]\nnode check.cjs SOURCE --convert NEW.html\nRead local UTF-8 files. Print counts only. Output files include full addresses and folder names. Never overwrites. Exit 1 for missing, 2 for errors, 3 for skipped records.",
    );
    return 0;
  }
  const compare = args.length === 2 || (args.length === 4 && args[2] === "--save-missing");
  const convert = args.length === 3 && args[1] === "--convert";
  if (!compare && !convert) throw Error("args");
  const out = args.length === 2 ? null : args[args.length - 1];
  if (out && !/\.html?$/i.test(path.extname(out))) throw Error("ext");
  const a = input(args[0]),
    b = compare ? input(args[1], true) : null;
  let items, counts;
  if (compare) {
    const result = H.compare(a, b);
    items = result.missing.map((r) => r.x);
    counts = result.counts;
  } else {
    items = a.items;
    counts = { source: a.items.length, omittedSource: a.omitted };
  }
  const incomplete = a.omitted || b?.omitted;
  counts.written = 0;
  if (out && items.length && !incomplete) {
    const data = H.write(items);
    fs.writeFileSync(out, data, { mode: 0o600, flag: "wx" });
    counts.written = items.length;
  }
  console.log(JSON.stringify(counts));
  if (incomplete) return 3;
  return counts.missing ? 1 : 0;
}
try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  const descriptions = {
    limit: "Expected a file of at most 32 MiB.",
    encoding: "Expected UTF-8.",
    ext: "Use an .html output path.",
    args: "Run node check.cjs --help.",
    EEXIST: "Output already exists.",
    folder: "Unclear folder structure.",
    depth: "Folder tree too deep.",
    large: "Input exceeds a size or record limit.",
    output: "Output is too large.",
    none: "No supported web bookmarks found.",
    empty: "Empty file.",
  };
  const k = error.kind ?? error.code ?? error.message;
  console.error(
    Object.hasOwn(descriptions, k) ? descriptions[k] : "Could not read or write the local files.",
  );
  process.exitCode = 2;
}
