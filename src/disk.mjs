import { lstat, open, readdir } from "node:fs/promises";
import path from "node:path";
import { constants } from "node:fs";
import { ignored, LIMITS } from "./vault.mjs";

export async function folder(base) {
  const stack = [{ abs: path.resolve(base), root: "" }],
    data = [];
  let hidden = 0;
  while (stack.length) {
    const { abs, root } = stack.pop();
    const dir = await lstat(abs);
    if (!dir.isDirectory() || dir.isSymbolicLink()) throw new Error("oneFolder");
    for (const ent of await readdir(abs, { withFileTypes: true })) {
      const rel = root + ent.name;
      if (ignored(rel) || ent.isSymbolicLink()) {
        hidden++;
        continue;
      }
      const h = path.join(abs, ent.name);
      if (ent.isDirectory()) {
        stack.push({ abs: h, root: rel + "/" });
        continue;
      }
      if (!ent.isFile()) {
        hidden++;
        continue;
      }
      if (data.length === LIMITS.entries) throw new Error("tooManyFiles");
      const s = await lstat(h);
      if (!s.isFile()) {
        hidden++;
        continue;
      }
      data.push({
        path: rel,
        size: s.size,
        read: async () => {
          const f = await open(h, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
          try {
            const stat = await f.stat();
            if (
              !stat.isFile() ||
              stat.ino !== s.ino ||
              stat.dev !== s.dev ||
              stat.size !== s.size ||
              stat.mtimeMs !== s.mtimeMs
            )
              throw new Error("changed");
            return await f.readFile();
          } finally {
            await f.close();
          }
        },
      });
    }
  }
  return { data, hidden };
}
