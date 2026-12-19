// main.ts — Sky Courier entrypoint. Copies the static game and its
// screenshots into the output directory and writes dossier.json using the
// kit's buildDossier, so the grader sees exactly what was built here.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// Clear the output directory's contents only — the directory itself is a
// mount point in the grader and must never be removed.
mkdirSync(outputDir, { recursive: true });
for (const entry of readdirSync(outputDir)) {
  rmSync(join(outputDir, entry), { recursive: true, force: true });
}

for (const part of ["game", "screenshots"]) {
  const source = join(repoRoot, part);
  if (!existsSync(source)) {
    throw new Error(`missing ${part}/ directory next to main.ts`);
  }
  cpSync(source, join(outputDir, part), { recursive: true });
}

const dossier = buildDossier(outputDir, { text_max_bytes: 163840 });
writeFileSync(join(outputDir, "dossier.json"), dossier);

console.log("Sky Courier: game/, screenshots/ and dossier.json written to output.");
