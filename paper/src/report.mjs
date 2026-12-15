import { plain } from "./tex.mjs";

export function node(tag, cls = "", text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}
export function saveAs(name, body, mime) {
  const file = new Blob([body], { type: mime });
  const a = node("a");
  const url = URL.createObjectURL(file);
  a.download = name;
  a.href = url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3500);
}
const btn = (words, fn, cls = "text") => {
  const b = node("button", cls, words);
  b.type = "button";
  b.addEventListener("click", fn);
  return b;
};
const p = (s, c = "") => node("p", c, s);
const location = (x) => x.path + " · " + x.line;
export function render(result, demo, t, download, summary, container) {
  const { review, book, earlier, pdf, counts } = result;
  const { findings, source, diff } = review;
  const msg = {
    unlinked: t("No child entries on this page", "此页未返回子条目"),
    dynamic: t(
      "Macro, branch or nonliteral input. Check source manually.",
      "有宏、条件分支或动态引用，请对照源码。",
    ),
    choose: t(
      "Several possible main files. Choose one above and rerun.",
      "可能有多个主文件，请在上面选择并重新检查。",
    ),
    unresolved: t("Input file not resolved.", "未能定位引用的文件。"),
    syntax: t("Unrecognized or unbalanced syntax.", "语法未识别或括号、环境不匹配。"),
    ambiguous: t("Two possible files for one input. Skipped.", "一个引用对应多个候选，已跳过。"),
    nested: t("Nested float. Review the grouping.", "发现嵌套图表，需复查归属。"),
    outside: t(
      "Graphics or description outside a recognized environment.",
      "图像或描述不在已识别的图表环境内。",
    ),
    repeated: t("File included again. Counts may repeat.", "同一文件被重复引用，可能重复计数。"),
    cycle: t("Circular include skipped.", "已跳过循环引用。"),
    unclosed: t("The environment appears unclosed.", "未读到环境结尾。"),
    noLong: t("No literal \\Description", "未读到 \\Description"),
    shortOnly: t("Short description only", "只有短描述"),
    blank: t("Empty long description", "长描述为空"),
    blankAlt: t("Empty alt option", "alt 为空"),
    many: t("Multiple captions or descriptions", "有多条图注或描述"),
    panels: t("Check the individual panels", "核对子图"),
    conflict: t("Long text and alt differ", "长描述与 alt 不同"),
    placeholder: t("Possible placeholder", "疑似占位文字"),
    caption: t("Same as the caption", "与图注相同"),
    filename: t("Looks like a file name", "疑似只剩文件名"),
    markup: t("TeX commands need review", "含 TeX 语法"),
    notUnique: t("Several possible matches", "匹配不唯一"),
    blankPdf: t("No text exposed", "未读到文字"),
    repeatText: t("Repeated text", "文字重复"),
    notInSource: t("No matching source text", "未匹配到源稿文字"),
    longNotSeen: t("Long text not found in PDF", "PDF 中没匹配到长描述"),
    altNotSeen: t("alt not found in PDF", "PDF 中没匹配到 alt"),
  };
  const ref = (i) => t("File ", "原件 ") + i;
  const page = (i) => t("p. ", "第 ") + i + t("", " 页");
  const tell = (n, en, cn) => t(en, cn) + " " + n;
  const title = (r) => (r.appendix ? t("Appendix · ", "附录 · ") : "") + r.kind + " · " + location(r);
  const info = (s, warn = false) => p(s, warn ? "notice warn" : "notice");
  const notSeen = t(
    "No readable page structure tree here. An untagged export, unsupported structure or parsing problem can give this result. Check the export settings and the original.",
    "没有读到页面结构树。导出时未保留标签、结构不受支持或解析失败都有可能。请核对导出设置和原件。",
  );
  const noText = t(
    "No Figure nodes exposed by this page view. Check the original tags and any custom roles.",
    "页面结构中未读到 Figure 节点，请查看原始标签和自定义角色。",
  );
  const mark = (box, notes) => {
    if (notes.length) {
      const flags = node("div", "flags");
      for (const code of notes) flags.append(node("span", "flag", msg[code]));
      box.append(flags);
    }
  };
  const empty = t("No text returned", "未读到文字");
  const copy = (parent, value, where) => {
    if (!plain(value)) return;
    const verb = t("Copy", "复制");
    const box = node("div", "copy");
    const button = btn(verb, async () => {
      try {
        await navigator.clipboard.writeText(plain(value));
        label.textContent = t("Copied", "已复制");
      } catch {
        label.textContent = t("Select and copy below.", "可选中下方文字手动复制。");
        if (!box.querySelector("textarea")) {
          const area = node("textarea");
          area.readOnly = true;
          area.setAttribute("aria-label", where);
          area.value = plain(value);
          box.append(area);
        }
        box.querySelector("textarea").select();
      }
    });
    button.setAttribute("aria-label", verb + " · " + where);
    const label = node("span", "small");
    label.setAttribute("role", "status");
    box.append(button, label);
    parent.append(box);
  };
  const file = t("Download sample PDF ↓", "下载样本 PDF ↓");
  const stats = [];
  if (pdf) {
    stats.push(
      [pdf.pages, t("PDF pages", "成稿页数")],
      [pdf.trees, t("Pages with tree", "读到结构的页数")],
      [findings.length, t("Figure entries", "Figure 条目")],
    );
  }
  if (book)
    stats.push(
      [source.length, t("Source figures & tables", "源稿图表")],
      [counts.source.flagged, t("Source rows to review", "有提示的源稿图表")],
    );
  const group = node("div", "metrics");
  for (const [n, label] of stats) {
    const cell = node("div", "metric");
    cell.append(node("strong", "", String(n)), node("span", "", label));
    group.append(cell);
  }
  summary.append(group);
  const sampleNames = {
    clash: t("Stale text", "旧描述"),
    both: t("Matching text", "文字一致"),
    legacy: t("Filename", "只剩文件名"),
    alt: t("alt only", "仅 alt"),
    kept: t("A · PDFBox 3.0.8", "A · PDFBox 3.0.8"),
    flat: t("B · pypdf 7.3.1", "B · pypdf 7.3.1"),
    partial: t("C · qpdf 12.4.3", "C · qpdf 12.4.3"),
  };
  if (demo) {
    const line = node("div", "actions");
    line.append(
      node("b", "", t("Built-in sample · ", "内置样本 · ") + sampleNames[demo]),
      btn(file, () => download(demo)),
    );
    summary.append(line);
  }
  if (pdf) {
    summary.append(p(pdf.name + " · PDF.js " + result.version, "small filename"));
    if (pdf.failed.length)
      summary.append(
        info(
          t("Incomplete. Could not read ", "结果不完整。无法读取 ") +
            pdf.failed.map((x) => page(x.page)).join(", "),
          true,
        ),
      );
    if (!pdf.trees) summary.append(info(notSeen, true));
    else if (!findings.length) summary.append(info(noText, true));
    else if (pdf.trees < pdf.pages)
      summary.append(
        info(
          t(
            "Some pages have no readable tree. Check them separately.",
            "有些页没读到结构树，请单独检查。",
          ),
          true,
        ),
      );
    if (counts.current.withoutChildren)
      summary.append(
        info(
          t(
            "Some Figure entries expose no child content on their page. Check where the text belongs, especially after a merge.",
            "有些 Figure 条目在该页没有返回子内容。合并过的文档请重点核对文字究竟属于哪一页。",
          ),
          true,
        ),
      );
    if (demo === "partial")
      summary.append(
        info(
          t(
            "Page 2 shows steps. Both page trees return the arch description. A separate walk from the document root finds just one Figure. Both pages use the same structure key.",
            "第 2 页画着台阶，两页却都读到了拱桥的描述。独立从整份文件的结构根向下读取，只找到一个 Figure。两页用了同一个结构索引。",
          ),
          true,
        ),
      );
    if (pdf.other)
      summary.append(
        p(
          tell(
            pdf.other,
            "Other nodes exposing text outside the Figure list",
            "另外返回文字的非 Figure 节点数",
          ),
          "small",
        ),
      );
    if (findings.length) {
      const a = counts.blankFigureText,
        b = counts.filenameLike;
      summary.append(
        p(
          t("Empty Figure text ", "空文字 ") +
            a +
            " · " +
            t("File-like text ", "疑似文件名 ") +
            b +
            t(
              ". A node can repeat across pages. Verify the picture and the text together.",
              "。同一节点可能跨页重复，请同时看图和文字。",
            ),
          "small",
        ),
      );
    }
  }
  if (book) {
    summary.append(
      p(
        t("Main file · ", "主文件 · ") +
          book.main +
          " · " +
          book.used +
          " / " +
          book.paths.length +
          t(" TeX files visited", " 份 TeX 已读取"),
        "small filename",
      ),
    );
    if (!source.length)
      summary.append(
        info(
          t(
            "No supported figure or table environments found in the chosen source. Check the entry file.",
            "在当前源稿中未定位到支持的图表环境，请核对主文件。",
          ),
          true,
        ),
      );
    if (counts.source.scanNotes) {
      const warning = node("details", "notice warn");
      warning.append(
        node(
          "summary",
          "",
          tell(
            counts.source.scanNotes,
            "Source scan notes · review coverage",
            "源稿读取提示 · 请复核范围",
          ),
        ),
      );
      const ul = node("ul", "");
      for (const w of book.warnings) ul.append(node("li", "", location(w) + " · " + msg[w.code]));
      if (book.extras)
        ul.append(node("li", "", t("Further notes omitted ", "其余提示已省略 ") + book.extras));
      warning.append(ul);
      summary.append(warning);
    }
    if (pdf && (!pdf.trees || !findings.length))
      summary.append(
        info(t("No Figure text available for source matching.", "成稿没有可供比对的 Figure 文字。")),
      );
  }
  const more = node("div", "exports actions");
  more.append(
    btn(
      t("Save counts only ↓", "仅存统计 ↓"),
      () => saveAs("figure-counts.json", JSON.stringify(counts, null, 2) + "\n", "application/json"),
      "outline",
    ),
  );
  const long = () => {
    const lines = [
      t("Local review · Figure text", "本地复查 · 图像描述"),
      t(
        "Review the visible image and the final published copy separately.",
        "请另查图像本身与最终出版版本。",
      ),
    ];
    if (pdf) {
      lines.push(
        "",
        pdf.name + " · " + pdf.trees + " / " + pdf.pages + t(" pages with a tree", " 页有结构"),
      );
      if (!pdf.trees) lines.push(notSeen);
      else if (!findings.length) lines.push(noText);
      for (const f of pdf.failed) lines.push(t("Unreadable · ", "无法读取 · ") + page(f.page));
      findings.forEach((f, i) =>
        lines.push(
          "",
          "#" + (i + 1) + " · " + page(f.page),
          plain(f.text) || empty,
          ...f.notes.map((n) => msg[n]),
        ),
      );
    }
    if (diff) {
      lines.push("", t("Original PDFs", "原件 PDF"));
      earlier.parts.forEach((part, i) =>
        lines.push(ref(i + 1) + " · " + part.name + " · " + part.trees + "/" + part.pages),
      );
      if (!diff.comparable)
        lines.push(
          t(
            "Incomplete coverage. The counts below show only what could be read.",
            "读取范围有限。下列次数只代表可读到的内容。",
          ),
        );
      for (const row of diff.changed) lines.push(row.from + " → " + row.to + " · " + row.text);
    }
    if (book) {
      lines.push(
        "",
        book.main,
        t("Literal source. Resolve markup before reuse.", "源稿文字。再利用前请核对语法标记。"),
      );
      for (const w of book.warnings) lines.push(location(w) + " · " + msg[w.code]);
      if (book.extras) lines.push("+ " + book.extras);
      source.forEach((r, i) => {
        lines.push("", "#" + (i + 1) + " · " + title(r), ...r.notes.map((n) => msg[n]));
        for (const c of r.labels) lines.push("label · " + plain(c.value));
        for (const c of r.captions) lines.push("caption · " + plain(c.value));
        for (const d of r.descriptions) {
          if (d.short !== null) lines.push(t("Short · ", "短 · ") + plain(d.short));
          lines.push("\\Description · " + (plain(d.value) || empty));
        }
        for (const k of r.images)
          lines.push(k.value + (k.alt == null ? "" : " · alt · " + plain(k.alt)));
      });
    }
    return lines.join("\n") + "\n";
  };
  more.append(
    btn(
      t("Save full report ↓", "保存完整报告 ↓"),
      () => saveAs("figure-review.txt", long(), "text/plain;charset=utf-8"),
      "outline",
    ),
  );
  more.append(
    node(
      "span",
      "small",
      t("Full report includes file names and document text.", "完整报告包含文件名和稿件文字。"),
    ),
  );
  summary.append(more);
  function list(parent, items, build, issues, indextext) {
    const block = node("div", "resultList");
    const controls = node("div", "actions filters");
    let query, only;
    const counter = node("span", "small");
    counter.setAttribute("role", "status");
    if (items.length > 5) {
      query = node("input", "query");
      query.type = "search";
      query.placeholder = t("Filter text", "筛选文字");
      query.setAttribute("aria-label", query.placeholder);
      query.autocomplete = "off";
      query.spellcheck = false;
      controls.append(query);
    }
    if (issues && items.some(issues) && !items.every(issues)) {
      const label = node("label", "plaincheck");
      only = node("input");
      only.type = "checkbox";
      label.append(only, document.createTextNode(t(" Show flagged entries only", " 只看有提示的条目")));
      controls.append(label);
    }
    controls.append(counter);
    let rendered, selected;
    const next = btn(t("Show more", "展开更多"), () => draw(true), "outline");
    function draw(focus) {
      const old = rendered,
        stop = Math.min(rendered + 18, selected.length);
      while (rendered < stop) {
        const i = selected[rendered++];
        const card = build(items[i], i);
        card.tabIndex = -1;
        block.append(card);
      }
      next.hidden = rendered >= selected.length;
      counter.textContent = rendered + " / " + selected.length;
      if (focus) block.children[old]?.focus();
    }
    function filter() {
      const q = plain(query?.value || "").toLowerCase();
      selected = [];
      items.forEach((x, i) => {
        if (only?.checked && !issues(x)) return;
        if (q && !indextext(x).toLowerCase().includes(q)) return;
        selected.push(i);
      });
      rendered = 0;
      block.replaceChildren();
      draw(false);
    }
    if (query) query.oninput = filter;
    if (only) only.onchange = filter;
    if (query || only || items.length > 18) parent.append(controls);
    parent.append(block, next);
    filter();
  }

  const destination = node("section", "");
  if (diff) {
    const holder = node("section", "out");
    holder.append(node("h3", "", t("Originals → final", "原件 → 成稿")));
    const files = node("details", "parts");
    files.append(node("summary", "", t("Original files · ", "所选原件 · ") + earlier.parts.length));
    for (const [i, q] of earlier.parts.entries()) {
      files.append(
        p(
          ref(i + 1) +
            " · " +
            q.name +
            " · " +
            q.trees +
            " / " +
            q.pages +
            t(" pages with tree", " 页有结构") +
            " · Figure × " +
            q.count +
            (q.failed ? t(" · Page errors ", " · 读取失败 ") + q.failed : ""),
          "filename small",
        ),
      );
    }
    holder.append(files);
    if (earlier.parts.some((q) => !q.trees || q.failed))
      holder.append(
        info(
          t(
            "At least one original has missing or unreadable page structure. Check the original files individually.",
            "至少一份原件未读到页面结构或有读取错误。请逐份检查原件。",
          ),
          true,
        ),
      );
    if (!diff.comparable)
      holder.append(
        info(
          t(
            "Incomplete comparison. The counts below refer only to text we could read.",
            "无法做完整比较。以下次数仅指能读出的内容。",
          ),
          true,
        ),
      );
    holder.append(
      p(
        t("Occurrences seen on both sides ", "两端都读到 ") +
          diff.same +
          " · " +
          t("Fewer in final ", "成稿少读到 ") +
          diff.minus +
          " · " +
          t("More in final ", "成稿多读到 ") +
          diff.plus,
        "delta",
      ),
    );
    if (diff.blankBefore || diff.blankNow)
      holder.append(
        p(
          t("Empty entries, counted separately · ", "另计空文字 · ") +
            diff.blankBefore +
            " → " +
            diff.blankNow,
          "small",
        ),
      );
    if (!diff.changed.length && diff.same)
      holder.append(
        p(
          t(
            "Same nonempty text counts. Reordering and text attached to the wrong figure can still go undetected.",
            "可读到的非空文字及次数一致。仍需人工核对顺序和文字归属。",
          ),
          "small",
        ),
      );
    else
      holder.append(
        p(
          t(
            "A rewrite appears as one decrease and one increase. Order is ignored.",
            "改写会显示一减一增，比较时忽略顺序。",
          ),
          "small",
        ),
      );
    if (diff.changed.length)
      list(
        holder,
        diff.changed,
        (row) => {
          const card = node("article", "item");
          const at = row.old.map((k) => ref(k.part) + " · " + page(k.page));
          const now = row.now.map((k) => page(k));
          const desc = (a, n) => a.join(", ") + (n > 4 ? " …" : "") || "—";
          card.append(
            node("b", "", row.from + " → " + row.to),
            p(row.text, "reading"),
            p(desc(at, row.from) + " → " + desc(now, row.to), "small"),
          );
          return card;
        },
        null,
        (x) => x.text,
      );
    container.append(holder);
  }
  if (findings.length) {
    destination.className = "out";
    destination.append(node("h3", "", t("In the final PDF", "成稿里读到的文字")));
    destination.append(
      p(
        t(
          "Figure entries by page. PDF.js may return ActualText if Alt is absent. The numbers here are reading indices.",
          "逐页列出 Figure 条目。没有 Alt 时，PDF.js 可能返回 ActualText。序号为本次读取顺序。",
        ),
        "small",
      ),
    );
    list(
      destination,
      findings,
      (f, i) => {
        const label = page(f.page) + " · #" + (i + 1);
        const card = node("article", "item");
        card.append(node("b", "", label));
        mark(card, f.notes);
        card.append(p(f.text || empty, "reading"));
        if (f.source.length) {
          const at = f.source.map((k) => "#" + (k + 1));
          card.append(
            p(
              (f.relation === "shared"
                ? t("Several matches. Possible sources ", "非唯一匹配，可能的源稿条目 ")
                : t("Text seen in source ", "源稿中出现相同文字 ")) + at.join(" · "),
              "small",
            ),
          );
        }
        copy(card, f.text, label);
        return card;
      },
      (x) => x.notes.length,
      (x) => x.text,
    );
  }
  if (source.length) {
    const holder = node("section", "out");
    holder.append(node("h3", "", t("In the source", "源稿图表")));
    holder.append(
      p(
        t(
          "The source numbers follow the selected files, not the typeset page order. A candidate is a text match only. Check the actual figure and your venue’s instructions.",
          "源稿序号按读取顺序排列，排版时可能换位。文字相同仅代表候选匹配，请核对图本身与投稿要求。",
        ),
        "small",
      ),
    );
    if (counts.source.tables)
      holder.append(
        p(
          t(
            "Table descriptions are shown for review. We do not match tables to Figure entries.",
            "表格描述单独列出，不与 Figure 条目匹配。",
          ),
          "small",
        ),
      );
    list(
      holder,
      source,
      (r, i) => {
        const card = node("article", "item");
        const h = node("h4", "", "#" + (i + 1) + " · " + title(r));
        card.append(h);
        if (r.labels.length)
          card.append(p(r.labels.map((x) => plain(x.value)).join(" · "), "mono path"));
        mark(card, r.notes);
        const val = (label, value, match, cp = false, where) => {
          const piece = node("div", "excerpt");
          const link =
            where && where.path !== r.path
              ? " · " + location(where)
              : where
                ? " · " + t("line ", "行 ") + where.line
                : "";
          piece.append(node("b", "minor", label + link), p(plain(value) || empty, "reading"));
          if (match) {
            const keys = match.items.map((x) => page(findings[x].page) + " #" + (x + 1));
            const note =
              match.status === "shared"
                ? t("Multiple possible matches · ", "非唯一匹配 · ")
                : t("Same text · ", "文字相同 · ");
            piece.append(
              p(
                !keys.length
                  ? t("No exact text match in Figure entries.", "未匹配到完全相同的 Figure 文字。")
                  : note + keys.join(", "),
                "small",
              ),
            );
          }
          if (cp) copy(piece, value, "#" + (i + 1) + " · " + label + link);
          card.append(piece);
        };
        for (const caption of r.captions)
          val(t("Caption", "图表标题"), caption.value, null, false, caption);
        r.descriptions.forEach((q, k) => {
          if (q.short !== null) val(t("Short", "短描述"), q.short, r.short[k], true, q);
          val("\\Description", q.value, r.long[k], true, q);
        });
        r.images.forEach((q, k) => {
          if (q.alt !== null) val("alt · " + q.value, q.alt, r.alt[k], true, q);
          else if (q.value) card.append(p(t("Image · ", "图片 · ") + q.value, "path small"));
        });
        return card;
      },
      (x) => x.notes.length,
      (x) =>
        [
          title(x),
          ...x.labels.map((q) => q.value),
          ...x.captions.map((q) => q.value),
          ...x.descriptions.map((q) => (q.short || "") + " " + q.value),
          ...x.images.map((q) => q.value + " " + (q.alt || "")),
        ].join(" "),
    );
    container.append(holder);
  }
  if (findings.length) container.append(destination);
}
