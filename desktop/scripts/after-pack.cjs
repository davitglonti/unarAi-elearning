const fs = require('fs');
const path = require('path');

const KEEP_LOCALES = new Set(['en-us.pak', 'ka.pak']);

/**
 * electron-builder afterPack hook:
 * Strips unused Chromium locale .pak files (~40 MB unpacked savings) while keeping English & Georgian.
 */
module.exports = async function afterPack(context) {
  const localesDir = path.join(context.appOutDir, 'locales');
  if (!fs.existsSync(localesDir)) return;

  let removedCount = 0;
  let removedBytes = 0;

  for (const entry of fs.readdirSync(localesDir)) {
    const lower = entry.toLowerCase();
    if (!lower.endsWith('.pak') || KEEP_LOCALES.has(lower)) {
      continue;
    }
    const fullPath = path.join(localesDir, entry);
    try {
      const stat = fs.statSync(fullPath);
      fs.unlinkSync(fullPath);
      removedCount += 1;
      removedBytes += stat.size;
    } catch {
      // ignore locked files
    }
  }

  const savedMb = (removedBytes / (1024 * 1024)).toFixed(2);
  console.log(`  • afterPack optimization: removed ${removedCount} unused locale files (saved ${savedMb} MB)`);
};
