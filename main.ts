// main.ts — hand-in for THE PASS REMEMBERS (Node 22, standard library
// only). Copies game/ and screenshots/ beside this file to /output and
// writes /output/dossier.json with the vendored make.fun game library,
// unchanged. Both grader runs write the same bytes: the copy is verbatim
// and buildDossier is deterministic over the same tree.
//
// Locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:  node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate scorer's caps for this competition: dossier source text is
// capped at 160 KiB, at most 4 screenshots of 256 KiB, game/ at most 993
// entries and 48 MiB, paths at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const dossier = buildDossier(out, caps);
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('THE PASS REMEMBERS handed in: game/, screenshots/, dossier.json (' +
  dossier.length + ' bytes) -> ' + out);
