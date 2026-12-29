const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { parseSemver, isNewerVersion, pickDownloadUrl } = require('../src/updateChecker');

describe('desktop updateChecker', () => {
  it('parses standard and prefixed semver tags', () => {
    assert.deepEqual(parseSemver('1.2.3'), [1, 2, 3]);
    assert.deepEqual(parseSemver('v2.0.1'), [2, 0, 1]);
    assert.deepEqual(parseSemver('desktop-v1.4.0-beta.1'), [1, 4, 0]);
    assert.deepEqual(parseSemver('invalid'), [0, 0, 0]);
  });

  it('compares versions accurately', () => {
    assert.equal(isNewerVersion('1.0.1', '1.0.0'), true);
    assert.equal(isNewerVersion('desktop-v1.2.0', '1.1.9'), true);
    assert.equal(isNewerVersion('1.0.0', '1.0.0'), false);
    assert.equal(isNewerVersion('0.9.9', '1.0.0'), false);
  });

  it('selects matching platform installer asset', () => {
    const release = {
      html_url: 'https://github.com/davitglonti/unarAi-elearning/releases/tag/v1.1.0',
      assets: [
        { name: 'UnarAi-Setup-1.1.0-x64.exe', browser_download_url: 'https://example.com/win.exe' },
        { name: 'UnarAi-1.1.0.dmg', browser_download_url: 'https://example.com/mac.dmg' },
        { name: 'UnarAi-1.1.0.AppImage', browser_download_url: 'https://example.com/linux.AppImage' },
      ],
    };

    assert.equal(pickDownloadUrl(release, 'win32'), 'https://example.com/win.exe');
    assert.equal(pickDownloadUrl(release, 'darwin'), 'https://example.com/mac.dmg');
    assert.equal(pickDownloadUrl(release, 'linux'), 'https://example.com/linux.AppImage');
  });
});
