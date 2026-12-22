import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const desktopRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(desktopRoot, '..');
const sourceDist = path.join(repoRoot, 'dist');
const targetDist = path.join(desktopRoot, 'web-dist');

console.log('Building UnarAi web frontend (Vite)...');
execSync('npm run build', {
  cwd: repoRoot,
  stdio: 'inherit',
});

if (!fs.existsSync(path.join(sourceDist, 'index.html'))) {
  throw new Error(`Expected built frontend at ${sourceDist}`);
}

fs.rmSync(targetDist, { recursive: true, force: true });
fs.cpSync(sourceDist, targetDist, { recursive: true });
console.log(`Synced web build -> ${targetDist}`);
