import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pngToIco from 'png-to-ico';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const desktopRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(desktopRoot, '..');

const sourceIcon = path.join(repoRoot, 'public', 'assets', 'unarai-app-icon.png');
const assetsDir = path.join(desktopRoot, 'assets');
const targetPng = path.join(assetsDir, 'icon.png');
const targetIco = path.join(assetsDir, 'icon.ico');

fs.mkdirSync(assetsDir, { recursive: true });

if (fs.existsSync(sourceIcon)) {
  fs.copyFileSync(sourceIcon, targetPng);
} else if (!fs.existsSync(targetPng)) {
  throw new Error(`Source icon not found at ${sourceIcon}`);
}

const icoBuffer = await pngToIco(targetPng);
fs.writeFileSync(targetIco, icoBuffer);
console.log(`Generated Windows icon: ${targetIco} (${icoBuffer.length} bytes)`);
