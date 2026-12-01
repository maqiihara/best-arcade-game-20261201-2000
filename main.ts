// Starkeeper entrypoint: hand the game in to make.fun.
//
// Copies the playable game and its screenshots into the grader's output
// directory, then writes the dossier the judge reads, using the kit's
// dossier builder on the copied tree.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// The grader mounts its output at /output; outside the grader the
// MAKEFUN_OUTPUT_DIR variable points at a scratch directory instead.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The repository root is the directory this file lives in.
const repoRoot = dirname(fileURLToPath(import.meta.url));

const gameSource = join(repoRoot, "game");
const shotsSource = join(repoRoot, "screenshots");

if (!existsSync(gameSource)) {
  throw new Error(`game/ not found under ${repoRoot}`);
}
if (!existsSync(shotsSource)) {
  throw new Error(`screenshots/ not found under ${repoRoot}`);
}

mkdirSync(outputDir, { recursive: true });

// Hand over the whole game tree and every screenshot, as they stand.
cpSync(gameSource, join(outputDir, "game"), { recursive: true });
cpSync(shotsSource, join(outputDir, "screenshots"), { recursive: true });

// The dossier is built from the copied tree, so what the judge reads is
// exactly what was handed in. Caps match the bounty: 160 KiB of source
// text, at most 4 screenshots of 256 KiB each, at most 993 game files
// totalling 48 MiB.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});

writeFileSync(join(outputDir, "dossier.json"), dossier);

if (!existsSync(join(outputDir, "dossier.json"))) {
  throw new Error(`dossier.json was not written under ${outputDir}`);
}
if (!existsSync(join(outputDir, "game", "index.html"))) {
  throw new Error(`game/index.html did not land under ${outputDir}`);
}

console.log(`Starkeeper handed in: game + screenshots copied to ${outputDir}, dossier.json written (${dossier.length} bytes).`);
