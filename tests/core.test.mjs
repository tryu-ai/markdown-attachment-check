import test from "node:test";
import assert from "node:assert/strict";
import { check, summary, asRelative } from "../src/check.mjs";
import { parseNote } from "../src/links.mjs";
import { LIMITS, inventory } from "../src/vault.mjs";
import { reportText } from "../src/text.mjs";
import { createHash } from "node:crypto";

function folder(obj) {
  return Object.entries(obj).map(([path, value]) => {
    const buf = Buffer.from(value);
    return { path, size: buf.length, read: async () => buf };
  });
}
const audit = (after, before, s = true) =>
  check({ current: folder(after), prior: before ? folder(before) : null, search: s });
const sha = (input) => createHash("sha256").update(input).digest("hex");
const two = {
  "a/list.md": "Visit the lake tomorrow.\n\n![Lake](photo.png)",
  "b/list.md": "Walk into the mountains again.\n\n![Hill](photo.png)",
  "a/photo.png": "lake",
  "b/photo.png": "hill",
};

test("identical names, different files, same size, all links work", async () => {
  const v = await audit({ ...two, "a/photo.png": "hill", "b/photo.png": "lake" }, two);
  assert.equal(v.counts.changed, 2);
  assert.equal(v.paired.withCopy, 2);
  assert.deepEqual(v.rows[0].copies, ["b/photo.png"]);
  assert.equal(v.rows[0].original, sha("lake"));
  assert.equal(v.rows[0].observed, sha("hill"));
  assert.equal(v.counts.gap, 0);
  assert.equal(v.rows[0].after.line, 3);
  assert.equal(v.current.hashed, 2);
  assert.equal(v.search.tested, 2);
});
test("order of enumeration cannot change results", async () => {
  const swapped = { ...two, "a/list.md": "Visit the lake tomorrow.\n\n![Lake](../b/photo.png)" };
  assert.deepEqual(
    await audit(swapped, two),
    await audit(Object.fromEntries(Object.entries(swapped).reverse()), two),
  );
});
test("a clean copy and a renamed file remain valid", async () => {
  const a = await audit(two, two);
  assert.equal(a.counts.same, 2);
  assert.equal(a.counts.changed, 0);
  const b = await audit(
    {
      "moved/list.md": "Visit the lake tomorrow.\r\n\r\n![[lake.webp|100]]",
      "b/list.md": two["b/list.md"],
      "folder/lake.webp": "lake",
      "b/photo.png": "hill",
    },
    two,
  );
  assert.equal(b.counts.same, 2);
  assert.equal(b.paired.movedNotes, 1);
  assert.equal(b.paired.renamed, 1);
});
test("unmatched slots are not guesses", async () => {
  const a = await audit({ "a/list.md": "Draft\n\n![lake](photo.png)", "copy.md": "![new](p.png)" }, two);
  assert.equal(a.paired.checked, 0);
  assert.equal(a.counts.unpaired, 3);
  assert.equal(a.counts.gap, 2);
  const b = await audit(
    { "x.md": "![](a.png)", "a.png": "bin" },
    { "y.md": "![](a.png)", "a.png": "bin" },
  );
  assert.equal(b.paired.checked, 0);
  assert.equal(b.counts.unpaired, 2);
});
test("a broken path has an exact copy elsewhere, with four identical copies", async () => {
  const old = { "src/after.md": "![Lake](lake.png)", "src/lake.png": "ok" };
  const b = {
    "src/after.md": old["src/after.md"],
    "try/a(o).svg": "ok",
    "z/夏天.png": "ok",
    "z/n2.jpg": "ok",
    "z/n3.jpg": "ok",
    "not-this.png": "OK",
  };
  const a = await audit(b, old);
  assert.equal(a.counts.gap, 1);
  assert.equal(a.rows[0].matches, 4);
  assert.equal(a.rows[0].copies.length, 3);
  assert.ok(a.rows[0].copies.includes("try/a(o).svg"));
  assert.equal(a.search.tested, 5);
  assert.equal(asRelative("src/after.md", "try/a(o).svg"), "../try/a%28o%29.svg");
  assert.equal(asRelative("x/y/z.md", "x/y/we #1.png"), "we%20%231.png");
  const c = await audit(b, old, false);
  assert.equal(c.rows[0].copies, undefined);
  assert.equal(c.current.hashed, 0);
});
test("forecast weights references, counts identical copies only once", async () => {
  let x = await audit({ ...two, "c/photo.png": "lake", "c/n.md": "![](photo.png) ![](photo.png)" });
  assert.equal(x.flat.conflicts, 1);
  assert.equal(x.flat.minimum, 1);
  assert.equal(x.flat.refsInConflicts, 4);
  assert.equal(x.rows[0].versions, 2);
  assert.equal(x.rows[0].files, 3);
  assert.equal(x.rows[0].sample[0].count, 3);
  x = await audit({ ...two, "a/photo.png": "hill" });
  assert.deepEqual([x.flat.repeated, x.flat.same, x.flat.minimum], [1, 1, 0]);
});
test("same basename in a wiki embed is ambiguous, even beside the note", async () => {
  const r = await audit({
    ...two,
    "a/list.md": "![[photo.png|caption]]\n![[./photo.png]]\n![[b/photo.png|300]]",
  });
  assert.equal(r.counts.check, 1);
  assert.equal(r.rows[0].after.reason, "ambiguous");
  assert.equal(r.counts.found, 3);
});
test("references, balanced parentheses, non-Latin names, angle URLs and PDF pages", async () => {
  const x = await audit({
    "docs/甲.md":
      '![x](p(a).png "title")\n![y](<t u.jpg>)\n![z][My ref]\n[report](../a.pdf#page=3)\n\n[MY REF]: ../a%20b/%E5%9B%BE.svg',
    "docs/p(a).png": "1",
    "docs/t u.jpg": "2",
    "a b/图.svg": "3",
    "a.pdf": "%pdf",
  });
  assert.equal(x.counts.found, 4);
  assert.deepEqual(
    x.rows.map((x) => x.after.line),
    [1, 2, 3, 4],
  );
});
test("wrong case, root paths, repeated percent encoding, normalization and traversal", async () => {
  const c = await audit({
    "d/q.md":
      "![](../note%25201.jpg) ![](../a.PNG) ![](file.png) ![](../../other.jpg) ![](../café.jpg) ![p](http://example.invalid/off.png) ![](../secret/absence.gif)",
    "note 1.jpg": "1",
    "a.png": "1",
    "file.png": "1",
    "cafe\u0301.jpg": "1",
    "absence.gif": "1",
  });
  assert.deepEqual(
    c.rows.map((x) => x.after.reason).sort(),
    ["twice", "spelling", "root", "outside", "spelling", "external", "name"].sort(),
  );
  assert.doesNotMatch(JSON.stringify(c), /example\.invalid/);
  assert.equal(c.current.hashed, 0);
});
test("YAML, code, comments and escaped markup do not count as live links", () => {
  const raw = [
    "---",
    "key: ![[cover.png]]",
    "---",
    "```",
    "![](code.png)",
    "```",
    "<!-- ![](private.jpg) -->",
    "",
    "    ![[not.png]]",
    "",
    "`![[name.png]]`",
    "\\![[no.png]]",
    "![link](real.png)",
  ].join("\n");
  const p = parseNote(raw);
  assert.equal(p.mentions.length, 1);
  assert.equal(p.mentions[0].line, 13);
  assert.equal(p.mentions[0].path, "real.png");
});
test("nested thumbnail and reference links in Markdown", () => {
  const p = parseNote("[![cover](p.png)](https://example.invalid) [file][A]\n\n[A]: /doc.pdf");
  assert.deepEqual(
    p.mentions.map((x) => x.path || x.reason),
    ["p.png", "nonrelative"],
  );
});
test("header, HTML and plain text image syntax", async () => {
  const v = await audit({
    "a.md": '---\nmsg: ok\n---\n<img src="remote.jpg">\n\n![broken](my image.png)\n\n![](t.png)',
  });
  assert.equal(v.counts.skipped, 2);
  assert.equal(v.counts.gap, 1);
  assert.equal(v.rows[0].after.line, 8);
});
test("Mem-style indexes count separate note links, no false attachment claims", async () => {
  const r = await audit({
    "collections/All.md": "[one](../notes/book.md)\n[two](../notes/tree.md)",
    "notes/book.md": "![](../attachments/a.png)",
    "attachments/a.png": "p",
    "export-report.md": "Notes with issues",
  });
  assert.deepEqual([r.current.noteLinks, r.current.attachments, r.current.resolved], [2, 1, 1]);
  assert.equal(r.counts.gap, 1);
  assert.equal(r.rows[0].after.type, "note");
});
test("incomplete hash, bad note and oversized input cannot pass", async () => {
  const prior = folder({ "n.md": "![](q.png)", "q.png": "yes" });
  const current = folder({
    "n.md": "![](q.png)",
    "q.png": "yes",
    "bad.md": new Uint8Array([255, 255, 255]),
  });
  current[1].size = LIMITS.asset + 1;
  const v = await check({ prior, current });
  assert.equal(v.counts.same, 0);
  assert.equal(v.counts.skipped, 2);
  assert.equal(v.current.unread, 1);
  await assert.rejects(check({ current: [...current, current[0]] }), /duplicatePath/);
});
test("do not mix ambiguous note pairs after a folder move", async () => {
  const text = "Copy of the complete archive.\n![pic](logo.png)";
  const left = { "one.md": text, "two.md": text, "logo.png": "old" };
  const right = { "three.md": text, "four.md": text, "logo.png": "new" };
  const result = await audit(right, left);
  assert.equal(result.paired.checked, 0);
  assert.equal(result.counts.unpaired, 4);
});
test("exclude dot folders and unreadable paths", () => {
  const x = inventory(
    folder({
      ".cache/unused.md": "x",
      "node_modules/test.md": "x",
      "nested/../bad.md": "x",
      "A.md": "x",
    }),
  );
  assert.equal(x.files.size, 1);
  assert.equal(x.excluded, 3);
});
test("paths only in the detailed report, no note text in either report", async () => {
  const v = await audit({ "personal-secret.md": "I am a private text ![](example-987.png)" });
  assert.match(reportText(v), /personal-secret/);
  for (const s of [reportText(v, false, { short: true }), JSON.stringify(summary(v))]) {
    assert.doesNotMatch(s, /private text|personal-secret|example-987/);
  }
  assert.doesNotMatch(JSON.stringify(v), /I am a private text/);
});

test("metadata changes leave a matchable template and preserve line numbers", async () => {
  const prior = { "a.md": "---\ntitle: ![skip](no.png)\n---\n![hello](p.png)", "p.png": "data" };
  const now = { "a.md": "---\r\nupdated: yes\r\naliases: [y]\r\n...\r\n![](q.png)", "q.png": "data" };
  const r = await audit(now, prior);
  assert.equal(r.counts.same, 1);
  assert.deepEqual([r.rows[0].before.line, r.rows[0].after.line], [4, 5]);
  assert.equal((await audit({ ...now, "a.md": "![](q.png)" }, prior)).counts.same, 1);
  assert.equal(parseNote("---\n# Unterminated\n![](a.png)").mentions.length, 1);
});

test("unique moved note templates compare positions and flag an intentional edit", async () => {
  const before = {
    "north/note.md": "# Some coastal photographs\n![[coast.jpg|photo]]",
    "north/coast.jpg": "before",
  };
  const now = {
    "south/draft.md": "# Some coastal photographs\n![a](view.png)",
    "south/view.png": "resized",
  };
  const r = await audit(now, before);
  assert.equal(r.counts.changed, 1);
  assert.equal(r.paired.movedNotes, 1);
  assert.equal(r.paired.withCopy, 0);
});
