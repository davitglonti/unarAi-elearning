const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  appMode: 'bundled', // 'dev' | 'bundled' | 'remote'
  appUrl: 'https://unarai.com',
  apiTarget: 'https://unarai.com',
  devUrl: 'http://localhost:5173',
  minimizeToTray: false,
};

function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return {};
  const result = {};
  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      result[key] = val;
    }
  } catch {
    // ignore malformed .env
  }
  return result;
}

function getUserConfigPath(app) {
  return path.join(app.getPath('userData'), 'desktop-config.json');
}

function readUserConfig(app) {
  try {
    const filePath = getUserConfigPath(app);
    if (!fs.existsSync(filePath)) return {};
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveUserConfig(app, patch) {
  try {
    const filePath = getUserConfigPath(app);
    const current = readUserConfig(app);
    const next = { ...current, ...patch };
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(next, null, 2), 'utf8');
    return next;
  } catch {
    return null;
  }
}

function resolveConfig(app) {
  const desktopRoot = path.resolve(__dirname, '..');
  const fileEnv = loadDotEnv(path.join(desktopRoot, '.env'));
  const userCfg = readUserConfig(app);
  const webDistIndex = path.join(desktopRoot, 'web-dist', 'index.html');
  const hasBundledDist = fs.existsSync(webDistIndex);

  const envMode = process.env.UNARAI_APP_MODE || fileEnv.UNARAI_APP_MODE;
  let appMode = envMode || userCfg.appMode || (hasBundledDist ? 'bundled' : 'remote');

  // If bundled mode was requested but web-dist does not exist, fall back cleanly
  if (appMode === 'bundled' && !hasBundledDist) {
    appMode = app.isPackaged ? 'remote' : 'dev';
  }

  const appUrl = (
    process.env.UNARAI_APP_URL ||
    fileEnv.UNARAI_APP_URL ||
    userCfg.appUrl ||
    DEFAULTS.appUrl
  ).replace(/\/+$/, '');

  const apiTarget = (
    process.env.UNARAI_API_TARGET ||
    fileEnv.UNARAI_API_TARGET ||
    userCfg.apiTarget ||
    DEFAULTS.apiTarget
  ).replace(/\/+$/, '');

  const devUrl = (
    process.env.UNARAI_DEV_URL ||
    fileEnv.UNARAI_DEV_URL ||
    userCfg.devUrl ||
    DEFAULTS.devUrl
  ).replace(/\/+$/, '');

  const minimizeToTray =
    typeof userCfg.minimizeToTray === 'boolean' ? userCfg.minimizeToTray : DEFAULTS.minimizeToTray;

  return {
    appMode,
    appUrl,
    apiTarget,
    devUrl,
    minimizeToTray,
    hasBundledDist,
    webDistDir: path.join(desktopRoot, 'web-dist'),
  };
}

module.exports = {
  resolveConfig,
  readUserConfig,
  saveUserConfig,
};
