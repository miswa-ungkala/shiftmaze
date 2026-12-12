// SHIFTMAZE hand-in program (Node 22, standard library only).
// The game is the static site in game/ (open game/index.html in Chrome, no
// network, no build step). This program copies game/ and screenshots/ beside
// it into /output and writes /output/dossier.json with the kit's vendored
// buildDossier, exactly as the maze bounty requires.
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   (then http://localhost:8080)
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handInShiftmaze(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, "game"), join(out, "game"), { recursive: true });
  mkdirSync(join(out, "screenshots"), { recursive: true });
  if (existsSync(join(here, "screenshots"))) {
    cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
  }
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, "dossier.json"), dossier);
  console.log("SHIFTMAZE handed in: game/ + screenshots/ + dossier.json (" + dossier.length + " chars)");
}

try {
  handInShiftmaze();
} catch (err) {
  console.error("SHIFTMAZE hand-in refused:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
