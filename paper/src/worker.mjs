import { WorkerMessageHandler } from "pdfjs-dist/build/pdf.worker.mjs";
import { getDocument, version } from "pdfjs-dist/build/pdf.mjs";
import { manuscript, problem, MAX_CHARS, MAX_FILES } from "./tex.mjs";
import { review, totals } from "./compare.mjs";

// PDF.js runs entirely in this disposable worker. No visual rendering, external
// resources, document actions, font loading, embedded files or TeX engines.
globalThis.pdfjsWorker = { WorkerMessageHandler };
const post = (data) => self.postMessage({ channel: "paper", ...data });
const MAX_PAGES = 600;
let pages = 0,
  nodes = 0,
  textSize = 0,
  stage = "",
  part = 0;
async function readPDF(file, partNumber) {
  part = partNumber;
  const task = getDocument({
    data: new Uint8Array(await read(file)),
    isEvalSupported: false,
    enableXfa: false,
    verbosity: 0,
    stopAtErrors: true,
    disableAutoFetch: true,
    useWorkerFetch: false,
    disableRange: true,
    disableStream: true,
    useWasm: false,
    disableFontFace: true,
    isOffscreenCanvasSupported: false,
    disableWorkerRendering: true,
    useSystemFonts: false,
    isImageDecoderSupported: false,
  });
  try {
    const doc = await task.promise;
    const figures = [],
      failed = [];
    let trees = 0,
      other = 0;
    if ((pages += doc.numPages) > MAX_PAGES) throw problem("large");
    for (let i = 1; i <= doc.numPages; i++) {
      if (i === 1 || i % 10 === 0)
        post({ progress: true, stage, part, current: i, total: doc.numPages });
      let tree;
      try {
        const page = await doc.getPage(i);
        tree = await page.getStructTree();
        page.cleanup();
      } catch {
        failed.push({ page: i, part });
        continue;
      }
      if (!tree) continue;
      trees++;
      const stack = [tree];
      while (stack.length) {
        if (++nodes > 400000) throw problem("large");
        const n = stack.pop();
        if (!n) continue;
        if (n.role === "Figure") {
          const text = typeof n.alt === "string" ? n.alt : "";
          if ((textSize += text.length) > 4000000 || text.length > 120000 || figures.length >= 3000)
            throw problem("large");
          figures.push({ page: i, part, text, noChildren: !n.children?.length });
        } else if (n.alt) other++;
        if (n.children) for (let k = n.children.length - 1; k >= 0; k--) stack.push(n.children[k]);
      }
    }
    return { name: file.name, pages: doc.numPages, trees, failed, figures, other };
  } finally {
    await task.destroy();
  }
}
async function originals(files) {
  const all = { pages: 0, trees: 0, failed: [], figures: [], other: 0, parts: [] };
  for (const f of files) {
    const data = await readPDF(f, all.parts.length + 1);
    for (const key of ["pages", "trees", "other"]) all[key] += data[key];
    all.figures.push(...data.figures);
    if (all.figures.length > 3000) throw problem("large");
    all.failed.push(...data.failed);
    all.parts.push({
      name: data.name,
      pages: data.pages,
      trees: data.trees,
      count: data.figures.length,
      failed: data.failed.length,
    });
  }
  return all;
}
async function readTeX(files, chosen) {
  if (files.length > MAX_FILES || files.reduce((n, f) => n + f.file.size, 0) > MAX_CHARS)
    throw problem("large");
  const dec = new TextDecoder("utf-8", { fatal: true });
  const texts = [];
  for (let k = 0; k < files.length; k++) {
    part = k + 1;
    const data = await read(files[k].file);
    try {
      const text = dec.decode(data);
      if (text.includes("\0")) throw problem("encoding");
      texts.push({ path: files[k].path, text });
    } catch {
      throw problem("encoding");
    }
  }
  part = 0;
  return manuscript(texts, chosen);
}
// WebKit cannot reliably read structured-cloned File objects in blob workers
// on file: pages. Ask the page for one buffer at a time.
let pending = null;
const read = (descriptor) =>
  new Promise((resolve, reject) => {
    if (pending) {
      reject(problem("transfer"));
      return;
    }
    pending = { index: descriptor.index, resolve, reject };
    post({ read: descriptor.index });
  });
let busy = false;
self.onmessage = async ({ data }) => {
  if (data?.command === "buffer") {
    if (pending && pending.index === data.index) {
      const { resolve, reject } = pending;
      pending = null;
      if (data.buf instanceof ArrayBuffer) resolve(data.buf);
      else reject(problem("transfer"));
    }
    return;
  }
  if (data?.command !== "inspect" || busy) return;
  busy = true;
  try {
    const { current, refs, tex, chosen } = data;
    if (!current && !tex.length) throw problem("start");
    if (refs.length > 20 || refs.reduce((n, f) => n + f.size, current?.size || 0) > 96 * 1024 * 1024)
      throw problem("large");
    stage = "final";
    const pdf = current ? await readPDF(current, 0) : null;
    stage = "refs";
    const earlier = refs.length ? await originals(refs) : null;
    stage = "source";
    const book = tex.length ? await readTeX(tex, chosen) : null;
    const result = { version, pdf, earlier, book, review: review(pdf, book, earlier) };
    result.counts = totals(result);
    // Keep one copy of the parsed rows for the main thread.
    if (book) delete book.rows;
    if (pdf) delete pdf.figures;
    if (earlier) delete earlier.figures;
    post({ result });
  } catch (error) {
    const code =
      error?.kind ||
      (error?.name === "PasswordException" ? "password" : stage === "source" ? "texRead" : "pdfRead");
    post({ error: code, stage, part });
  }
};
