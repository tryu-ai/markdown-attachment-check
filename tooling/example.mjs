// Write small, original fixtures for trying the CLI and the browser pickers.
import { example } from "../src/pictures.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
for (const type of ["before", "swap", "move", "missing"]) {
  const files = type === "before" ? example().prior : example(type).current;
  for (const [key, value] of Object.entries(files)) {
    const out = fileURLToPath(new URL("../example/" + type + "/" + key, import.meta.url));
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, value);
  }
}
