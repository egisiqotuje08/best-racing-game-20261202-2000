// TIDELINE GP handoff program: copy game/ and screenshots/ to the output dir, then write dossier.json.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = process.cwd();
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const gameDir = join(repoDir, 'game');
const shotsDir = join(repoDir, 'screenshots');
if (!existsSync(join(gameDir, 'index.html'))) {
  throw new Error('game/index.html missing: run from the repository root');
}
if (!existsSync(shotsDir)) {
  throw new Error('screenshots/ missing: run from the repository root');
}

mkdirSync(outputDir, { recursive: true });
rmSync(join(outputDir, 'game'), { recursive: true, force: true });
rmSync(join(outputDir, 'screenshots'), { recursive: true, force: true });
cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('TIDELINE GP dossier.json written: ' + dossier.length + ' bytes to ' + outputDir);
