const https = require('https');

const DEFAULT_RELEASES_API =
  'https://api.github.com/repos/davitglonti/unarAi-elearning/releases/latest';

function parseSemver(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^(desktop-)?v/i, '')
    .split('-')[0];
  const parts = cleaned.split('.').map((n) => parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return [0, 0, 0];
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

function isNewerVersion(latest, current) {
  const a = parseSemver(latest);
  const b = parseSemver(current);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return false;
}

function pickDownloadUrl(release, platform = process.platform) {
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const matcher =
    platform === 'win32'
      ? /\.exe$/i
      : platform === 'darwin'
      ? /\.dmg$/i
      : /\.AppImage$/i;
  const matched = assets.find(
    (a) => typeof a?.name === 'string' && matcher.test(a.name) && typeof a?.browser_download_url === 'string'
  );
  return matched?.browser_download_url || release?.html_url || 'https://github.com/davitglonti/unarAi-elearning/releases';
}

function fetchLatestRelease(apiUrl = DEFAULT_RELEASES_API, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      apiUrl,
      {
        headers: {
          'User-Agent': 'UnarAi-Desktop-Updater',
          Accept: 'application/vnd.github+json',
        },
        timeout: timeoutMs,
      },
      (res) => {
        if (res.statusCode && res.statusCode >= 400) {
          res.resume();
          reject(new Error(`GitHub API returned HTTP ${res.statusCode}`));
          return;
        }
        let raw = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Update check timed out'));
    });
    req.on('error', reject);
  });
}

async function checkForDesktopUpdate({
  currentVersion,
  platform = process.platform,
  apiUrl = DEFAULT_RELEASES_API,
} = {}) {
  const release = await fetchLatestRelease(apiUrl);
  const latestVersion = String(release?.tag_name || '').trim();
  const hasUpdate = Boolean(latestVersion) && isNewerVersion(latestVersion, currentVersion);
  return {
    hasUpdate,
    currentVersion: String(currentVersion || '0.0.0'),
    latestVersion: latestVersion.replace(/^(desktop-)?v/i, '') || String(currentVersion || '0.0.0'),
    downloadUrl: pickDownloadUrl(release, platform),
    releaseUrl: release?.html_url || 'https://github.com/davitglonti/unarAi-elearning/releases',
    notes: typeof release?.body === 'string' ? release.body.slice(0, 500) : '',
  };
}

module.exports = {
  parseSemver,
  isNewerVersion,
  pickDownloadUrl,
  checkForDesktopUpdate,
};
