// main.ts — hand-in program: copies game/ and screenshots/ to the output
// directory and writes dossier.json with the kit's buildDossier.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The scorer's caps: text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the gate would refuse (4 screenshots of 256 KiB,
// 993 game entries, 48 MiB of game files, 1000-byte paths).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(root, "game"), join(out, "game"), { recursive: true });
cpSync(join(root, "screenshots"), join(out, "screenshots"), { recursive: true });
try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
} catch (err) {
  console.error("main.ts: dossier refused:", err instanceof Error ? err.message : err);
  process.exit(1);
}
console.log("ember-coast-karts: game, screenshots and dossier written to", out);
