// SPDX-License-Identifier: Apache-2.0
"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const H = require("../src/rest.js");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  { spawnSync } = require("node:child_process");
const sample = (name) => fs.readFileSync(path.join(__dirname, "../sample", name), "utf8");
const a = H.parse(sample("trip.md")),
  b = H.parse(sample("arrival.html"));
const one = (url) => H.parse(url);
const list = (vs) => one(vs.map((v, i) => "- [Entry " + i + "](" + v + ")").join("\n"));
const html = (inside) => "<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<DL><p>\n" + inside + "\n</DL><p>\n";
test("same counts hide one lost fragment and one missing occurrence", () => {
  const c = H.compare(a, b);
  assert.deepEqual(c.counts, {
    source: 8,
    arrival: 8,
    covered: 6,
    missing: 2,
    fewer: 1,
    absent: 1,
    extra: 2,
    changed: 2,
    moved: 1,
    renamed: 1,
    rewritten: 0,
    omittedSource: 0,
    omittedArrival: 0,
  });
  assert.deepEqual(
    c.missing.map((m) => [m.x.title, m.fewer]),
    [
      ["Lens guide", false],
      ["Shared map", true],
    ],
  );
  assert.equal(H.compare(a, H.parse(sample("trip.html"))).same.length, 8);
  const recovered = H.parse(H.write(c.missing.map((m) => m.x)));
  assert.deepEqual(
    recovered.items.map((x) => x.folders),
    [
      ["Studio", "Field notes"],
      ["Studio", "Workshop"],
    ],
  );
  const third = H.parse(H.write([...b.items, ...recovered.items]));
  assert.deepEqual([H.compare(a, third).missing.length, H.compare(a, third).extra.length], [0, 2]);
  assert.equal(H.compare(a, H.parse(H.write([...b.items, ...a.items]))).extra.length, 8);
});
test("count repeats while reserving the surviving exact folder and title", () => {
  const src = one(
    "# X\n- [one](https://example.org)\n# Y\n- [two](https://example.org)\n- [two](https://example.org)",
  );
  const end = one("# Y\n- [two](https://example.org)");
  const c = H.compare(src, end);
  assert.equal(c.counts.fewer, 2);
  assert.equal(c.same[0].x.line, 4);
  assert.equal(c.same[0].y.line, 2);
  assert.equal(c.extra.length, 0);
});
test("browser serialization is explicit, no broad tracking cleanup", () => {
  const rewrites = [
    ["https://EXAMPLE.org:443", "https://example.org/"],
    ["https://example.com/学习#键盘", "https://example.com/%E5%AD%A6%E4%B9%A0#%E9%94%AE%E7%9B%98"],
    ["https://example.net/a/../b", "https://example.net/b"],
  ];
  for (const [x, y] of rewrites) {
    const c = H.compare(one(x), one(y)).counts;
    assert.equal(c.missing, 0);
    assert.equal(c.rewritten, 1);
  }
  for (const [x, y] of [
    ["/abc", "/abc/"],
    ["/key#one", "/key#two"],
    ["/#", "/"],
    ["/a?x=1", "/a?x=2"],
    ["/?utm_source=private", "/"],
    ["/a%2Fb", "/a/b"],
    ["/a", "/A"],
    ["/?a=1&b=2", "/?b=2&a=1"],
    ["/?q=a+b", "/?q=a%20b"],
  ]) {
    const p = "https://example.org";
    assert.equal(H.compare(one(p + x), one(p + y)).counts.absent, 1);
  }
});
test("parse Markdown headings, plain links and brackets with balanced paths", () => {
  const x = one(
    "\uFEFF# A\r\n### C\r\n* <https://example.com/a>\r\n1. [word](https://example.net/p(a))\r\n## B\r\nhttps://example.com/d?x=1&y=2\n\n- <https://example.com/t>",
  );
  assert.deepEqual(
    x.items.map((i) => i.folders),
    [
      ["A", "C"],
      ["A", "C"],
      ["A", "B"],
      ["A", "B"],
    ],
  );
  assert.equal(x.items[1].raw, "https://example.net/p(a)");
  assert.equal(x.omitted, 0);
  assert.equal(H.compare(x, H.parse(H.write(x.items))).same.length, 4);
});
test("parse quoted href, entity escaping, nested folder and icon metadata", () => {
  const src = html(
    '<Dt><h3 ADD_DATE="0">Travel &amp; Play</h3>\n<dl><p>\n<DT><A DATA-TITLE="href=example" hReF=\'https://example.net/play?x=1&amp;y=2\' ICON="small">One &lt; two &amp; &#x4E09;</A>\n</DL>',
  );
  const doc = one(src),
    r = doc.items[0];
  assert.equal(r.raw, "https://example.net/play?x=1&y=2");
  assert.equal(r.title, "One < two & 三");
  assert.deepEqual(r.folders, ["Travel & Play"]);
  const txt = H.write(doc.items);
  assert.ok(!txt.includes("ICON"));
  assert.equal(H.compare(doc, H.parse(txt)).same.length, 1);
});
test("unknown content is reported, no destinations opened or active content exported", () => {
  const marks = one(
    [
      "https://example.net/a",
      "title with two links https://example.org/ and https://example.org/t",
      "text only",
      "[image](data:image/png,xx)",
      "- https://owner@invalid/a",
      "http://example.com/e x",
      "- [two](https://example.org/a) [b](https://example.org/b)",
      "[unclosed](https://example.org/a(b)",
      "~~~",
      "https://example.org/inside",
      "~~~",
    ].join("\n"),
  );
  assert.equal(marks.items.length, 1);
  assert.equal(marks.omitted, 8);
  const bad = one(
    html(
      '<DT><A HREF="https://example.com/">&#60;image&#62;</A>\n<DT><A HREF="about:blank">browser</A>\n<DT><A HREF="https://example.org" HREF="https://example.com">two</A>',
    ),
  );
  assert.equal(bad.omitted, 2);
  const out = H.write(bad.items);
  assert.ok(out.includes("&lt;image&gt;") && !out.includes("<image>") && !out.includes("about:"));
  assert.equal(H.parse(out).items.length, 1);
});
test("empty destination must be an explicit, balanced bookmarks folder", () => {
  const none = html("");
  assert.throws(() => one(none));
  assert.equal(H.compare(a, H.parse(none, { allowEmptyBook: true })).missing.length, 8);
  assert.throws(() => H.parse("", { allowEmptyBook: true }));
  assert.throws(() => H.parse(html("<A href='about:blank'>X</A>"), { allowEmptyBook: true }));
  for (const v of [
    "<dl>\n<DT><A href='https://example.net'>one</A>",
    html("<DT><H3>Folder</H3>"),
    html("<DL><p>"),
    html("<DT><a href='https://example.net'>a</a>\n</DL>"),
  ]) {
    assert.throws(() => one(v));
  }
});
test("line, link, depth and path limits", () => {
  assert.throws(
    () => one("a".repeat(H.limits.line + 1)),
    (e) => e.kind === "large",
  );
  assert.throws(
    () => one("https://example.org\n".repeat(H.limits.links + 1)),
    (e) => e.kind === "large",
  );
  assert.throws(
    () => one(html("<H3>folder</H3>\n<DL>\n".repeat(H.limits.depth + 1))),
    (e) => e.kind === "depth",
  );
  assert.throws(
    () => one("# " + "X".repeat(H.limits.title + 1) + "\nhttps://example.org"),
    (e) => e.kind === "folder",
  );
});
test("500 randomized pairs match an independent multiset oracle", () => {
  let state = 47;
  function rnd(n) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state % n;
  }
  function doc() {
    const lines = [];
    const k = 1 + rnd(45);
    for (let i = 0; i < k; i++)
      lines.push(
        "# Desk " +
          rnd(6) +
          "\n- [Page " +
          rnd(8) +
          "](https://example.org/" +
          rnd(7) +
          "#" +
          rnd(2) +
          ")",
      );
    return one(lines.join("\n"));
  }
  function counts(d) {
    const m = {};
    for (const x of d.items) m[x.raw] = (m[x.raw] || 0) + 1;
    return m;
  }
  for (let run = 0; run < 500; run++) {
    const x = doc(),
      y = doc(),
      p = counts(x),
      q = counts(y);
    const expected = Object.keys(p).reduce((s, k) => s + Math.max(0, p[k] - (q[k] || 0)), 0);
    const diff = H.compare(x, y);
    assert.equal(diff.counts.missing, expected);
    assert.equal(diff.counts.extra, expected + y.items.length - x.items.length);
    const filled = H.parse(H.write([...y.items, ...diff.missing.map((m) => m.x)]));
    const done = H.compare(x, filled).counts;
    assert.equal(done.missing, 0);
    assert.equal(done.extra, diff.extra.length);
  }
});
test("CLI supports count-only checks, no overwrite and no writing partial results", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rest-test-"));
  const first = path.join(tmp, "source.md"),
    last = path.join(tmp, "last.html"),
    out = path.join(tmp, "delta.html");
  function cli(...args) {
    return spawnSync(process.execPath, [path.join(__dirname, "../check.cjs"), ...args], {
      encoding: "utf8",
    });
  }
  try {
    fs.writeFileSync(first, sample("trip.md"));
    fs.writeFileSync(last, sample("arrival.html"));
    const r = cli(first, last, "--save-missing", out);
    assert.equal(r.status, 1);
    assert.equal(JSON.parse(r.stdout).written, 2);
    assert.ok(!r.stdout.includes("http"));
    const stamp = fs.readFileSync(out);
    assert.equal(cli(first, last, "--save-missing", out).status, 2);
    assert.deepEqual(fs.readFileSync(out), stamp);
    fs.unlinkSync(out);
    assert.equal(cli(first, first).status, 0);
    fs.appendFileSync(first, "\nMixed prose\n");
    assert.equal(cli(first, last, "--save-missing", out).status, 3);
    assert.ok(!fs.existsSync(out));
    const error = cli(first + "/unavailable", last);
    assert.equal(error.status, 2);
    assert.ok(!error.stderr.includes(tmp));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
