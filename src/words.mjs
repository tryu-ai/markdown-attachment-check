export const dictionary = {
  groups: {
    changed: ["Different bytes", "内容变化"],
    gap: ["Missing path", "路径不存在"],
    check: ["Needs review", "需核对"],
    unpaired: ["Unpaired notes", "未能配对的笔记"],
    skipped: ["Not checked", "未检查"],
    collision: ["Name conflicts", "同名冲突"],
    same: ["Same bytes", "内容相同"],
    found: ["File present", "文件存在"],
    recovered: ["Now resolves", "现在能找到"],
  },
  reasons: {
    external: ["Remote or absolute link. No request made.", "外部或绝对地址，未访问。"],
    nonrelative: ["Outside the relative path rules.", "超出相对路径的检查范围。"],
    anchor: ["Only a fragment.", "只有页内锚点。"],
    "encoded-path": ["Encoded path separator. Check in your app.", "分隔符被编码，请在原应用核对。"],
    encoding: ["Could not decode the destination.", "无法解析地址编码。"],
    outside: ["The link goes above the selected folder.", "路径超出所选文件夹。"],
    ambiguous: ["Multiple files match this wiki link.", "多份文件都符合这条双链。"],
    spelling: ["Check letter case or Unicode spelling.", "请核对大小写或字符编码。"],
    twice: [
      "A second URL decode finds a file. Check for double encoding.",
      "再次解码才能找到文件，请检查是否重复编码。",
    ],
    root: [
      "This path exists from the folder root, not beside the note.",
      "从根目录能找到文件，按笔记所在目录解析时未找到。",
    ],
    name: ["The path is missing. Another file has the same name.", "原路径不存在，别处有同名文件。"],
    missing: ["No file at this path in the selection.", "所选范围内找不到这个文件。"],
    empty: ["The file is empty.", "文件为空。"],
    tooBigNote: ["The note exceeds a reading limit.", "笔记超出读取上限。"],
    unread: ["Unreadable file or non-UTF-8 text.", "读取失败或并非 UTF-8 文本。"],
    unparsed: ["The note could not be parsed.", "这篇笔记未能解析。"],
    html: ["An HTML media element was skipped.", "跳过了一处含媒体标签的 HTML。"],
    syntax: ["Check this Markdown image by hand.", "此处的图片语法需要手工核对。"],
    length: ["The destination is too long to check.", "引用路径过长。"],
    tooBigAsset: ["The file exceeds a size or hashing limit.", "文件超出单项或累计计算上限。"],
    unreadAsset: ["Could not read the file for the byte check.", "无法读取文件进行内容比对。"],
    text: [
      "Note text or link structure changed. Compare by hand.",
      "正文或链接结构有变化，请手工核对。",
    ],
    oldOnly: ["No confident match for this earlier note.", "这篇原笔记没有可靠的配对。"],
    newOnly: ["No confident match for this current note.", "这篇新笔记没有可靠的配对。"],
  },
  errors: {
    noFiles: [
      "No readable files selected. Use an unpacked folder.",
      "没有可读文件。请选择解压后的文件夹。",
    ],
    noNotes: [
      "No Markdown notes found. Choose the folder containing your .md files.",
      "没有发现 Markdown 笔记。请选择包含 .md 文件的文件夹。",
    ],
    oneFolder: ["Choose one folder at a time.", "一次请选择一个文件夹。"],
    tryPicker: ["Choose a folder with the button instead.", "请改用按钮选择文件夹。"],
    tooManyFiles: ["Over 80,000 entries. Choose a smaller folder.", "条目超过 80,000 项，请缩小范围。"],
    tooManyLinks: [
      "Too many references. Check smaller folders.",
      "引用过多，请分成几个较小的目录检查。",
    ],
    duplicatePath: [
      "Duplicate paths in the selection. Try one folder.",
      "存在重复的文件路径，请单独选择一个文件夹。",
    ],
    local: [
      "Your browser could not start a local worker. Use a current desktop browser or the offline CLI.",
      "浏览器未能启动本地检查。可换用新版桌面浏览器，或使用离线命令行。",
    ],
    failed: [
      "Reading stopped. Try a smaller folder or select it again.",
      "读取中断。请重新选择或缩小范围。",
    ],
  },
  stages: {
    reading: ["Reading notes", "读取笔记"],
    comparing: ["Comparing attachments", "比对附件"],
    grouping: ["Checking identical names", "检查重名"],
    looking: ["Finding matching copies", "查找内容相同的文件"],
    listing: ["Listing files", "读取目录"],
  },
  groupsText: {
    changed: [
      "This place in the note opens a file with a different SHA-256. Check whether you meant to edit, convert or replace it.",
      "同一位置的文件 SHA-256 已改变。请确认你是否编辑、转码或替换过原件。",
    ],
    same: [
      "The targets at this position have identical SHA-256 values.",
      "这处引用在前后两份目录指向的文件 SHA-256 相同。",
    ],
    found: [
      "The local path resolves to a nonempty file. This does not test its contents.",
      "本地路径指向非空文件。此项仅检查路径。",
    ],
    recovered: [
      "The current file resolves. There was no earlier file to compare by content.",
      "现在能找到文件，缺少可用于内容比对的原件。",
    ],
    collision: [
      "If only one version of this filename remains, at least this many links would point to different bytes. Keep each path or give files distinct names before merging.",
      "如果同名文件只能保留一份，至少这么多处会指向不同内容。请保留子目录或在合并前分别命名。",
    ],
  },
};
export function words(zh = false) {
  const w = {};
  for (const [key, items] of Object.entries(dictionary))
    w[key] = Object.fromEntries(Object.entries(items).map(([id, v]) => [id, v[zh ? 1 : 0]]));
  return w;
}
export function cleanLabel(x) {
  return String(x).replace(
    /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u061c\u2028-\u202e\u2066-\u2069]/g,
    (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
  );
}
export function reason(row, w) {
  return (
    (row.state === "recovered" ? w.groupsText.recovered + " " : "") +
    (w.reasons[row.reason || row.after?.reason || row.before?.reason] || w.groupsText[row.state] || "")
  );
}
