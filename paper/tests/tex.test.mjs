import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync as read } from "node:fs";
import { manuscript, canonical, placeholder, fileLike, MAX_FILES, MAX_CHARS } from "../src/tex.mjs";
import { review, totals } from "../src/compare.mjs";

const raw = String.raw;
const bundle = (obj, key) =>
  manuscript(
    Object.entries(obj).map(([path, text]) => ({ path, text })),
    key,
  );
const parse = (text) => bundle({ "main.tex": text });
const fig = (body) => "\\begin{figure}\n" + body + "\n\\end{figure}";
const pdf = (...alts) => ({
  pages: 2,
  trees: 2,
  failed: [],
  other: 0,
  figures: alts.map((text, i) => ({ text, part: 1, page: i + 1 })),
});
const codes = (m) => m.warnings.map((x) => x.code);

test("controlled manuscript fixtures", () => {
  for (const key of ["both", "alt", "legacy", "clash"]) {
    const source = read(new URL("../demo/" + key + ".tex", import.meta.url), "utf8");
    const book = parse(source);
    assert.deepEqual(codes(book), []);
    const [r] = book.rows;
    assert.equal(r.line, 10);
    assert.equal(r.labels[0].value, "fig:view");
    assert.equal(r.captions[0].value, "An elevation of the footbridge.");
    assert.equal(r.images[0].value, "bridge.pdf");
    assert.equal(r.descriptions.length, key === "alt" ? 0 : 1);
    assert.deepEqual(r.notes, { alt: ["noLong"], legacy: [], both: [], clash: ["conflict"] }[key]);
  }
});
test("optional descriptions, nested groups and commas", () => {
  const [r] = parse(
    fig(raw`\includegraphics[width=2cm,alt={A, B and {C}.}]{one}
 \Description[Short {]} here]{A, B and {C}.}`),
  ).rows;
  assert.equal(r.descriptions[0].short, "Short {]} here");
  assert.equal(r.images[0].alt, "A, B and {C}.");
  assert.deepEqual(r.notes, ["markup"]);
});
test("comments, escaped punctuation, Unicode and line counting", () => {
  const value =
    "% line\r\n\\begin{table*}\r\n\\Description{55\\% in % ignored}\r\n     A\\&B.}\\end{table*}";
  const [r] = parse(value).rows;
  assert.equal(r.line, 2);
  assert.equal(r.descriptions[0].line, 3);
  assert.equal(canonical(r.descriptions[0].value), "55% in A&B.");
  assert.equal(canonical(" A\u0300  甲   "), "À 甲");
});
test("skip inert examples, definitions, comments and end matter", () => {
  const r = parse(raw`
 % \begin{figure}
 \verb|\begin{figure}|
 \begin{minted}{tex}\begin{table}\end{table}\end{minted}
 \begin{comment}\begin{figure}\end{figure}\end{comment}
 \newcommand{\missing}[1]{\begin{figure}\end{figure}}
 \def\sample#1{\Description{#1}}
 \begin{figure}\Description{Test}\end{figure}
 \end{document}
 \begin{table}\end{table}`);
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].kind, "figure");
  assert.deepEqual(codes(r), ["dynamic", "dynamic"]);
});
test("multiple documents require an explicit choice", () => {
  const files = { "a.tex": raw`\documentclass{article}`, "main.tex": raw`\documentclass{acmart}` };
  assert.deepEqual(codes(bundle(files)), ["choose"]);
  assert.equal(bundle(files, "a.tex").main, "a.tex");
  assert.deepEqual(codes(bundle(files, "main.tex")), []);
});
test("resolve literal dependencies with root and local paths", () => {
  const b = bundle({
    "root/main.tex": raw`\begin{document}\input{fig/e}\appendix\include{tail}\end{document}`,
    "root/fig/e.tex": fig(raw`\input{../legend}`),
    "root/legend.tex": raw`\Description{A}`,
    "root/tail.tex": raw`\begin{margintable}\end{margintable}`,
  });
  assert.equal(b.used, 4);
  assert.equal(b.rows[0].descriptions[0].path, "root/legend.tex");
  assert.equal(b.rows[1].table, true);
  assert.equal(b.rows[1].appendix, true);
  assert.deepEqual(codes(b), []);
});
test("do not guess includes or load external paths", () => {
  const b = bundle({
    "main.tex": raw`\begin{document}\input{fig/one}\input{/tmp/t}\input{../e}\input{\folder/a}\includeonly{c}`,
    "fig/one.tex": raw`\input{same}\input{main}`,
    "fig/same.tex": fig(""),
    "same.tex": fig(""),
  });
  assert.equal(b.rows.length, 0);
  assert.deepEqual(codes(b), [
    "ambiguous",
    "cycle",
    "unresolved",
    "unresolved",
    "unresolved",
    "dynamic",
  ]);
});
test("teaser, repeated appendix and subfigures", () => {
  const b = bundle({
    "main.tex": raw`\documentclass{acmart}
 \begin{teaserfigure}\end{teaserfigure}
 \appendix\input{foo}\input foo `,
    "foo.tex": fig(raw`\begin{subfigure}{1cm}\caption{A}\includegraphics{x}\label{x}\end{subfigure}
 \includegraphics{b}\caption{All}\label{both}\Description{Two scenes}`),
  });
  assert.equal(b.rows.length, 3);
  assert.deepEqual(
    b.rows[1].captions.map((x) => x.value),
    ["All"],
  );
  assert.equal(b.rows[2].appendix, true);
  assert.deepEqual(b.rows[1].notes, ["panels"]);
  assert.deepEqual(codes(b), ["repeated"]);
});
test("report missing and malformed structures explicitly", () => {
  assert.deepEqual(codes(parse(raw`\begin{figure}\Description{broken`)), ["syntax", "unclosed"]);
  assert.deepEqual(codes(parse(raw`\Description{custom}`)), ["outside"]);
  assert.deepEqual(codes(parse(raw`\iftrue\begin{table}\end{figure}\fi`)), [
    "dynamic",
    "syntax",
    "unclosed",
  ]);
  assert.deepEqual(codes(parse(raw`\input{nothing}`)), ["unresolved"]);
});
test("bounds and duplicate paths", () => {
  assert.throws(() => manuscript(Array(MAX_FILES + 1).fill({ path: "p", text: "" })), /large/u);
  assert.throws(() => parse("a".repeat(MAX_CHARS + 1)), /large/u);
  assert.throws(() => bundle({ "a.tex": "", "./a.tex": "" }), /duplicate/u);
  assert.throws(() => parse(fig("\\Description{" + "{".repeat(155))), /large/u);
  assert.throws(() => parse(fig("").repeat(1801)), /large/u);
});
test("literal empty descriptions, captions, separate keys", () => {
  for (const [s, notes] of [
    [raw`\Description[Only a short text]{}`, ["shortOnly"]],
    [raw`\Description{   }`, ["blank"]],
    [raw`\Description{TODO: finish}`, ["placeholder"]],
    [raw`\includegraphics[alt={}]{cover}`, ["noLong", "blankAlt"]],
    [raw`\caption[short]{A caption}\Description{A caption}`, ["caption"]],
  ]) {
    assert.deepEqual(parse(fig(s)).rows[0].notes, notes);
  }
  assert.equal(fileLike("images/chart.PDF"), true);
  assert.equal(fileLike("The file is named bridge.png"), false);
  assert.equal(placeholder("TODO list on the left"), false);
  assert.equal(placeholder("待补充"), true);
});
test("changes in order never force a match", () => {
  const source = parse(fig(raw`\Description{A}`) + fig(raw`\Description{B}`));
  const out = review(pdf("B", "A"), source, pdf("A", "B"));
  assert.deepEqual(
    out.findings.map((x) => x.source),
    [[1], [0]],
  );
  assert.deepEqual(
    out.source.map((x) => x.long[0].items),
    [[1], [0]],
  );
  assert.deepEqual(out.diff.changed, []);
  assert.equal(out.diff.same, 2);
});
test("copying an answer twice is not two unique matches", () => {
  const src = parse(fig(raw`\Description{Same}\includegraphics[alt=Same]{a}`));
  assert.equal(review(pdf("Same"), src).source[0].long[0].status, "found");
  const out = review(pdf("Same", "Same"), src, pdf("Same", "New"));
  assert.equal(out.findings[0].relation, "shared");
  assert.deepEqual([out.diff.plus, out.diff.minus, out.diff.same], [1, 1, 1]);
  assert.equal(out.diff.changed[0].to, 2);
  assert.equal(out.diff.changed[0].from, 1);
});
test("PDF text can match alt while differing from the long description", () => {
  const src = parse(fig(raw`\Description{forty}\includegraphics[alt=fourteen]{a}`));
  const out = review(pdf("fourteen"), src);
  assert.equal(out.source[0].alt[0].status, "found");
  assert.deepEqual(out.source[0].notes, ["conflict", "longNotSeen"]);
});
test("unreadable structures and table descriptions stay distinct", () => {
  const src = parse(fig(raw`\Description{Visible}`) + raw`\begin{table}\Description{Data}\end{table}`);
  const out = review({ ...pdf(), trees: 0 }, src, pdf("Visible"));
  assert.equal(out.diff.comparable, false);
  assert.equal(out.source[0].long[0], null);
  assert.equal(review(pdf("x"), src).source[1].long[0], null);
});
test("summary cannot include names, words or labels", () => {
  const p = { ...pdf("SECRET1", "img.jpg", ""), name: "SECRET2.pdf" };
  const book = bundle({ "SECRET3.tex": fig(raw`\label{SECRET4}\Description{SECRET5}`) });
  const earlier = pdf("SECRET6");
  const short = totals({ pdf: p, earlier, book, review: review(p, book, earlier) });
  assert.equal(short.blankFigureText, 1);
  assert.equal(short.filenameLike, 1);
  assert.ok(!JSON.stringify(short).includes("SECRET"));
});
