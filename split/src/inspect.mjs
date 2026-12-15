// Library-independent orchestration. The PDF.js build is supplied by the caller.
// This is a read-only inventory of two specific attachment surfaces.
export const LIMIT = {
  files: 60,
  one: 25 * 1024 ** 2,
  total: 96 * 1024 ** 2,
  pages: 1200,
  refs: 400,
  attachment: 16 * 1024 ** 2,
  decoded: 80 * 1024 ** 2,
};
export const budget = () => ({ pages: 0, refs: 0, decoded: 0 });
export function checkFiles(sizes) {
  if (!sizes.length) return "choose";
  if (sizes.length > LIMIT.files) return "files";
  if (
    sizes.some((n) => !Number.isSafeInteger(n) || n < 0 || n > LIMIT.one) ||
    sizes.reduce((a, b) => a + b, 0) > LIMIT.total
  )
    return "size";
  return "";
}
export const failure = (code = "pdf") => ({ pages: null, checked: 0, refs: [], issues: [code] });
function issue(info, code) {
  if (!info.issues.includes(code)) info.issues.push(code);
}
async function fingerprint(data) {
  const buffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buffer), (v) => v.toString(16).padStart(2, "0")).join("");
}
export async function inspect(api, data, used, report = () => {}) {
  const info = { pages: null, checked: 0, refs: [], issues: [] };
  if (used.pages >= LIMIT.pages || used.refs >= LIMIT.refs || used.decoded >= LIMIT.decoded)
    return failure("limit");
  if (!data || data.byteLength === 0) return failure("pdf");
  if (data.byteLength > LIMIT.one) return failure("size");
  let job;
  try {
    job = api.getDocument({
      data,
      verbosity: 0,
      isEvalSupported: false,
      stopAtErrors: true,
      enableXfa: false,
      disableAutoFetch: true,
      disableRange: true,
      disableStream: true,
      useWorkerFetch: false,
      useWasm: false,
      disableFontFace: true,
      isOffscreenCanvasSupported: false,
      isImageDecoderSupported: false,
    });
    const doc = await job.promise;
    info.pages = doc.numPages;
    async function add(meta, id, page) {
      if (used.refs >= LIMIT.refs) {
        issue(info, "limit");
        return false;
      }
      used.refs++;
      const ref = {
        page,
        name: typeof meta?.filename === "string" ? meta.filename : "",
        hash: null,
        bytes: null,
      };
      info.refs.push(ref);
      if (used.decoded >= LIMIT.decoded) {
        issue(info, "limit");
        return false;
      }
      try {
        const available = meta?.content;
        const content =
          available instanceof Uint8Array
            ? available
            : typeof id === "string"
              ? await doc.getAttachmentContent(id)
              : null;
        if (!(content instanceof Uint8Array)) {
          issue(info, "content");
          return true;
        }
        used.decoded += content.byteLength;
        ref.bytes = content.byteLength;
        if (used.decoded > LIMIT.decoded || content.byteLength > LIMIT.attachment) {
          issue(info, "limit");
          return used.decoded < LIMIT.decoded;
        }
        if (!content.byteLength) {
          issue(info, "empty");
          return true;
        }
        ref.hash = await fingerprint(content);
      } catch {
        issue(info, "content");
      }
      return true;
    }
    try {
      const files = await doc.getAttachments();
      if (files)
        for (const [id, item] of files) {
          if (!(await add(item, id, null))) return info;
        }
    } catch {
      issue(info, "catalog");
    }
    for (let i = 1; i <= doc.numPages; i++) {
      if (used.pages >= LIMIT.pages) {
        issue(info, "limit");
        break;
      }
      used.pages++;
      if (i === 1 || i === doc.numPages || i % 10 === 0) report(i, doc.numPages);
      let page;
      try {
        page = await doc.getPage(i);
        for (const a of await page.getAnnotations({ intent: "any" })) {
          if (a.annotationType === api.AnnotationType.FILEATTACHMENT || a.subtype === "FileAttachment") {
            if (!(await add(a.file, a.fileId, i))) return info;
          }
        }
        info.checked++;
      } catch {
        issue(info, "page");
      } finally {
        page?.cleanup();
      }
    }
  } catch (e) {
    issue(info, e?.name === "PasswordException" ? "locked" : "pdf");
  } finally {
    if (job)
      try {
        await job.destroy();
      } catch {
        issue(info, "pdf");
      }
  }
  return info;
}
