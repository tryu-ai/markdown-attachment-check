import { check } from "./check.mjs";
import { example } from "./pictures.mjs";
import { words } from "./words.mjs";

function demoFiles(data) {
  return Object.entries(data).map(([path, text]) => {
    const bytes = new TextEncoder().encode(text);
    return { path, size: bytes.length, read: () => bytes };
  });
}
// Page-side reads also work in WebKit with a file:// document. A local worker
// receives a single transferred buffer at a time and never a filesystem handle.
let waiting = null;
function fromFiles(items, side) {
  return items.map(({ path, size }, i) => ({
    path,
    size,
    read: () =>
      new Promise((resolve, reject) => {
        if (waiting) {
          reject(new Error("busy"));
          return;
        }
        waiting = { resolve, reject };
        postMessage({ read: [side, i] });
      }),
  }));
}
self.onmessage = async ({ data: q }) => {
  if (q.kind === "bytes") {
    if (waiting) {
      const { resolve, reject } = waiting;
      waiting = null;
      if (q.bytes) resolve(q.bytes);
      else reject(new Error("read"));
    }
    return;
  }
  let last = 0;
  try {
    const demo = q.demo ? example(q.demo) : null;
    const current = demo ? demoFiles(demo.current) : fromFiles(q.current, "current");
    const prior = demo ? demoFiles(demo.prior) : q.prior ? fromFiles(q.prior, "prior") : null;
    const result = await check({ prior, current, search: q.search !== false }, (...progress) => {
      if (!demo && performance.now() - last > 110) {
        postMessage({ progress });
        last = performance.now();
      }
    });
    if (!result.current.notes || (result.before && !result.before.notes)) throw new Error("noNotes");
    if (!result.current.read || (result.before && !result.before.read)) throw new Error("failed");
    postMessage({ result });
  } catch (e) {
    const known = words().errors;
    postMessage({ error: Object.hasOwn(known, e.message) ? e.message : "failed" });
  }
};
