#!/usr/bin/env node
import { check, summary } from "./src/check.mjs";
import { words } from "./src/words.mjs";
import { reportText } from "./src/text.mjs";
import { folder } from "./src/disk.mjs";

async function main(args) {
  const pos = [],
    flags = new Set();
  let literal = false;
  for (const arg of args) {
    if (!literal && arg === "--") {
      literal = true;
      continue;
    }
    if (!literal && arg.startsWith("-")) flags.add(arg);
    else pos.push(arg);
  }
  const zh = flags.has("--zh");
  const help = flags.has("--help") || flags.has("-h");
  if (
    help ||
    [...flags].some((f) => !["--no-search", "--json", "--counts", "--zh", "--strict"].includes(f)) ||
    ![1, 2].includes(pos.length) ||
    (flags.has("--json") && flags.has("--counts"))
  ) {
    console.log(
      zh
        ? "node cli.mjs [--counts | --json] [--zh] [--no-search] [--strict] [--] [原目录] 当前目录\n默认报告和 --json 含本地路径。--counts 只写汇总。--strict 在有问题、模拟冲突或未检查项时返回 1。"
        : "node cli.mjs [--counts | --json] [--zh] [--no-search] [--strict] [--] [before] current\nText and --json include local paths. --counts prints only aggregate JSON. --strict exits 1 for findings, simulated conflicts or incomplete checks.",
    );
    return help ? 0 : 2;
  }
  const w = words(zh);
  try {
    const last = await folder(pos.at(-1));
    const old = pos.length === 2 ? await folder(pos[0]) : null;
    if (!last.data.length || (old && !old.data.length)) throw new Error("noFiles");
    const report = await check({
      current: last.data,
      prior: old?.data,
      search: !flags.has("--no-search"),
    });
    report.current.excluded += last.hidden;
    if (old) report.before.excluded += old.hidden;
    if (!report.current.notes || (old && !report.before.notes)) throw new Error("noNotes");
    if (flags.has("--counts")) console.log(JSON.stringify(summary(report), null, 2));
    else if (flags.has("--json")) console.log(JSON.stringify(report, null, 2));
    else process.stdout.write(reportText(report, zh));
    const issues = ["changed", "gap", "check", "collision", "unpaired", "skipped", "recovered"].some(
      (key) => report.counts[key],
    );
    const empty = report.paired ? !report.paired.checked : !report.current.attachments;
    return flags.has("--strict") &&
      (issues || empty || report.current.excluded || report.before?.excluded)
      ? 1
      : 0;
  } catch (err) {
    console.error(w.errors[err.message] || w.errors.failed);
    return 2;
  }
}
process.exitCode = await main(process.argv.slice(2));
