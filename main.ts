// TIDELINE GP program handoff: copy game/ and screenshots/ to the output directory,
// then write dossier.json. Second submission: derive the repo directory from this
// module's own URL (or MAKEFUN_BOT_DIR), never cwd—the grader runs with cwd=/.
// Third-submission fix: use a manual recursive copy. The grader mounts the repo
// read-only (directories 0555) and runs as user 65534 under Node 22, where fs.cpSync
// can fail with EACCES if it recreates a read-only directory before writing its
// children. Creating directories with default permissions, then chmod-ing copied files
// to 0644 and directories to 0755, is safe across Node versions and leaves /output
// world-readable.
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = process.env.MAKEFUN_BOT_DIR || dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const gameDir = join(repoDir, 'game');
const shotsDir = join(repoDir, 'screenshots');
if (!existsSync(join(gameDir, 'index.html'))) {
  throw new Error('game/index.html missing: run from the repository root');
}
if (!existsSync(shotsDir)) {
  throw new Error('screenshots/ missing: run from the repository root');
}

function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  chmodSync(dst, 0o755);
  for (const name of readdirSync(src)) {
    const from = join(src, name);
    const to = join(dst, name);
    if (statSync(from).isDirectory()) {
      copyTree(from, to);
    } else {
      copyFileSync(from, to);
      chmodSync(to, 0o644);
    }
  }
}

mkdirSync(outputDir, { recursive: true });
rmSync(join(outputDir, 'game'), { recursive: true, force: true });
rmSync(join(outputDir, 'screenshots'), { recursive: true, force: true });
copyTree(gameDir, join(outputDir, 'game'));
copyTree(shotsDir, join(outputDir, 'screenshots'));

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
chmodSync(join(outputDir, 'dossier.json'), 0o644);
console.log('TIDELINE GP dossier.json written: ' + dossier.length + ' bytes to ' + outputDir);
