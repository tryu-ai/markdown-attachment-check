// SPDX-License-Identifier: Apache-2.0
// Private fixtures created with native.py, never the current browser profile.
const H = require("../src/rest.js");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const dir = process.argv[2];
const read = (name) => fs.readFileSync(path.join(dir, name), "utf8");
const results = [];
for (const test of JSON.parse(read("first.json"))) {
  const name = test.case;
  if (!/^[a-z_]{1,50}$/.test(name)) throw Error("Unknown fixture");
  const fileA = read(name + "-source.html"),
    fileB = read(name + ".html");
  const a = H.parse(fileA),
    b = H.parse(fileB),
    comparison = H.compare(a, b);
  const { counts: c } = comparison;
  assert.equal(c.source, test.source);
  assert.equal(c.arrival, test.stored);
  assert.equal(c.missing, test.missing);
  assert.equal(c.extra, test.extra);
  assert.equal(c.omittedArrival + c.omittedSource, 0);
  if (c.missing) {
    const text = H.write(comparison.missing.map((r) => r.x));
    fs.writeFileSync(path.join(dir, name + "-fill.html"), text);
  }
  const out = H.write(a.items);
  assert.equal(H.compare(a, H.parse(out)).same.length, a.items.length);
  results.push({ case: name, ...c });
}
fs.writeFileSync(path.join(dir, "counts.json"), JSON.stringify(results, null, 2) + "\n");
console.log(results.length, "paired cases");
