import { WorkerMessageHandler } from "pdfjs-dist/build/pdf.worker.mjs";
import { getDocument, AnnotationType, version } from "pdfjs-dist/build/pdf.mjs";
import { inspect, budget, failure } from "./inspect.mjs";
globalThis.pdfjsWorker = { WorkerMessageHandler };
const used = budget();
const api = { getDocument, AnnotationType };
let busy = false;
self.onmessage = async ({ data }) => {
  if (busy || data?.command !== "scan") return;
  busy = true;
  const { i, bytes } = data;
  try {
    const value = await inspect(api, new Uint8Array(bytes), used, (p, n) =>
      self.postMessage({ type: "progress", i, p, n }),
    );
    self.postMessage({ type: "scan", i, value, version });
  } catch {
    self.postMessage({ type: "scan", i, value: failure(), version });
  } finally {
    busy = false;
  }
};
