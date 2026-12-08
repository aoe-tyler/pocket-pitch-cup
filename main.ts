// Pocket Pitch Cup: the hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ — no build step, no network — and
// this program hands it in: it copies game/ and screenshots/ into the output
// directory and writes dossier.json there with buildDossier from the vendored
// make.fun library, under the scorer's own caps. Run it twice and the output is
// byte for byte the same: the copy is a plain copy and the dossier is a pure
// function of the files.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: at most 4 screenshots of 256 KiB, at
// most 993 entries and 48 MiB under game/, no path under game/ over 1000 bytes,
// and the dossier's source text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from the entrant, so this line is read on a
  // local run, before submitting: it names the file and the cap it broke.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
