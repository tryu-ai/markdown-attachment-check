import { words, reason, cleanLabel } from "./words.mjs";
export function reportText(report, zh = false, { short = false } = {}) {
  const t = (en, cn) => (zh ? cn : en),
    w = words(zh);
  const { current: c, before: b, paired: p, flat: f, counts } = report;
  const lines = [t("Still Attached?  /  Local review", "图还对吗？  /  本地复核")];
  function stats(x, title) {
    lines.push(
      title +
        "  " +
        x.read +
        "/" +
        x.notes +
        t(" notes read, ", " 篇笔记已读，") +
        x.files +
        t(" files in scope, ", " 份文件，") +
        x.excluded +
        t(" excluded.", " 项未纳入。"),
    );
    lines.push(
      x.resolved +
        "/" +
        x.attachments +
        t(" attachment paths resolved. ", " 条附件路径能找到文件。") +
        x.noteLinks +
        t(" local note references. ", " 条本地笔记引用。") +
        x.hashed +
        t(" files hashed.", " 个文件计算了内容指纹。"),
    );
  }
  if (b) stats(b, t("Before", "原目录"));
  stats(c, t("Current", "当前目录"));
  if (p)
    lines.push(
      p.checked +
        "/" +
        p.slots +
        t(" paired attachment positions compared by SHA-256. ", " 处配对引用完成内容比对。") +
        p.notes +
        t(" paired notes.", " 篇笔记已配对。"),
    );
  if (f)
    lines.push(
      t(
        "One file per exact name, within checked groups only. Minimum changed references: ",
        "每个文件名只留一份，已检查组中最少改变的引用数为 ",
      ) +
        f.minimum +
        t(". Skipped groups: ", "。跳过的组数为 ") +
        f.skipped,
    );
  for (const [key, v] of Object.entries(counts)) if (v) lines.push("  " + w.groups[key] + "  " + v);
  lines.push(
    t(
      "Review the export report and keep both originals. Unsupported links and missing source items may not appear here.",
      "请保留两份原件并查看源应用的导出报告。未支持的语法和从未导出的内容可能不会列出。",
    ),
  );
  if (short) return lines.join("\n") + "\n";
  lines.push("", t("LOCAL DETAILS · Includes your file paths", "本地明细 · 包含你的文件路径"));
  for (const row of report.rows) {
    lines.push("", w.groups[row.state] + "  " + reason(row, w));
    if (row.minimum)
      lines.push(t("Minimum changed: ", "最少改变 ") + row.minimum + " / " + row.references);
    for (const [x, txt] of [
      [row.before, t("Before", "之前")],
      [row.after, t("Current", "现在")],
    ]) {
      if (!x) continue;
      lines.push(
        txt +
          "  " +
          cleanLabel(x.n) +
          (x.line ? ":" + x.line : "") +
          (x.p || x.want ? "  →  " + cleanLabel(x.p || x.want) : ""),
      );
      if (x.options)
        for (const key of x.options) lines.push(t("Hint only  ", "仅供核对  ") + cleanLabel(key));
    }
    if (row.paths) for (const key of row.paths) lines.push("  " + cleanLabel(key));
    if (row.original) lines.push("SHA-256  " + row.original);
    if (row.observed) lines.push("SHA-256  " + row.observed);
    if (row.copies)
      for (const key of row.copies)
        lines.push(t("Original bytes here  ", "在这里找到原文件内容  ") + cleanLabel(key));
    if (row.matches > 3)
      lines.push(
        t("Matches, showing first three  ", "共有以下数量的匹配项，上方列出前三个  ") + row.matches,
      );
    if (row.unavailable || row.searchPartial)
      lines.push(t("Copy search incomplete.", "未完成全部副本查找。"));
  }
  return lines.join("\n") + "\n";
}
