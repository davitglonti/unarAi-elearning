const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { Transform } = require('stream');
const { safeStorage } = require('electron');

const INDEX_FILE = 'index.json';
const KEY_FILE = '.vault.key';

function sanitizeId(raw) {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
}

/**
 * Adds a 64-bit block increment to a 16-byte big-endian AES-CTR counter (IV).
 * Enables O(1) random-access decryption for HTTP 206 Range video seeking.
 */
function incrementCounter(ivBuffer, blockOffset) {
  const counter = Buffer.from(ivBuffer);
  let carry = BigInt(blockOffset);
  for (let i = counter.length - 1; i >= 0 && carry > 0n; i -= 1) {
    const sum = BigInt(counter[i]) + (carry & 0xffn);
    counter[i] = Number(sum & 0xffn);
    carry = (carry >> 8n) + (sum >> 8n);
  }
  return counter;
}

class OfflineVideoManager {
  constructor(app) {
    this.app = app;
    this.baseDir = path.join(app.getPath('userData'), 'offline-videos');
    this.indexPath = path.join(this.baseDir, INDEX_FILE);
    this.keyPath = path.join(this.baseDir, KEY_FILE);
    this.activeDownloads = new Map(); // lessonId -> { abort: fn }
    this.masterKey = null;
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  getMasterKey() {
    if (this.masterKey) return this.masterKey;
    fs.mkdirSync(this.baseDir, { recursive: true });

    if (fs.existsSync(this.keyPath)) {
      try {
        const stored = fs.readFileSync(this.keyPath);
        if (safeStorage?.isEncryptionAvailable?.()) {
          const hex = safeStorage.decryptString(stored);
          const buf = Buffer.from(hex, 'hex');
          if (buf.length === 32) {
            this.masterKey = buf;
            return this.masterKey;
          }
        } else {
          const buf = Buffer.from(stored.toString('utf8').trim(), 'hex');
          if (buf.length === 32) {
            this.masterKey = buf;
            return this.masterKey;
          }
        }
      } catch {
        // regenerate key if corrupted
      }
    }

    const freshKey = crypto.randomBytes(32);
    const hex = freshKey.toString('hex');
    if (safeStorage?.isEncryptionAvailable?.()) {
      fs.writeFileSync(this.keyPath, safeStorage.encryptString(hex));
    } else {
      fs.writeFileSync(this.keyPath, hex, 'utf8');
    }
    this.masterKey = freshKey;
    return this.masterKey;
  }

  readIndex() {
    try {
      if (!fs.existsSync(this.indexPath)) return {};
      const parsed = JSON.parse(fs.readFileSync(this.indexPath, 'utf8'));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  writeIndex(indexObj) {
    fs.mkdirSync(this.baseDir, { recursive: true });
    const tmpPath = `${this.indexPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(indexObj, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.indexPath);
  }

  getEncryptedFilePath(lessonId) {
    return path.join(this.baseDir, `${sanitizeId(lessonId)}.uvid`);
  }

  list(userId = null) {
    const index = this.readIndex();
    const items = [];
    let dirty = false;

    for (const [id, entry] of Object.entries(index)) {
      const filePath = this.getEncryptedFilePath(id);
      if (!fs.existsSync(filePath)) {
        delete index[id];
        dirty = true;
        continue;
      }
      if (userId && entry.userId && String(entry.userId) !== String(userId)) {
        continue;
      }
      items.push(entry);
    }

    if (dirty) this.writeIndex(index);
    return items.sort((a, b) => new Date(b.downloadedAt || 0) - new Date(a.downloadedAt || 0));
  }

  getEntry(lessonId) {
    const safeId = sanitizeId(lessonId);
    const index = this.readIndex();
    const entry = index[safeId];
    if (!entry) return null;
    const filePath = this.getEncryptedFilePath(safeId);
    if (!fs.existsSync(filePath)) return null;
    return { ...entry, filePath };
  }

  delete(lessonId) {
    const safeId = sanitizeId(lessonId);
    this.cancel(safeId);

    const filePath = this.getEncryptedFilePath(safeId);
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // ignore unlink error
    }

    const index = this.readIndex();
    if (index[safeId]) {
      delete index[safeId];
      this.writeIndex(index);
    }
    return true;
  }

  clearAll(userId = null) {
    const items = this.list(userId);
    for (const item of items) {
      this.delete(item.lessonId);
    }
    return true;
  }

  cancel(lessonId) {
    const safeId = sanitizeId(lessonId);
    const active = this.activeDownloads.get(safeId);
    if (active) {
      active.abort();
      this.activeDownloads.delete(safeId);
      return true;
    }
    return false;
  }

  download(payload, onProgress) {
    const safeId = sanitizeId(payload?.lessonId);
    if (!safeId || !payload?.videoUrl) {
      return Promise.reject(new Error('არასწორი ლექციის ან ვიდეოს მონაცემები.'));
    }

    if (this.activeDownloads.has(safeId)) {
      return Promise.reject(new Error('ეს ვიდეო უკვე იტვირთება.'));
    }

    const key = this.getMasterKey();
    const iv = crypto.randomBytes(16);
    const finalPath = this.getEncryptedFilePath(safeId);
    const tmpPath = `${finalPath}.tmp`;

    return new Promise((resolve, reject) => {
      let currentReq = null;
      let writeStream = null;
      let aborted = false;

      const cleanupTmp = () => {
        try {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        } catch {
          // ignore
        }
      };

      const abort = () => {
        aborted = true;
        try {
          currentReq?.destroy();
        } catch {}
        try {
          writeStream?.destroy();
        } catch {}
        cleanupTmp();
      };

      this.activeDownloads.set(safeId, { abort });

      const apiOriginUrl = (() => {
        try {
          return new URL(payload.apiTarget || 'https://unarai.com');
        } catch {
          return new URL('https://unarai.com');
        }
      })();
      const allowedAuthOrigins = new Set([apiOriginUrl.origin, 'https://unarai.com', 'https://www.unarai.com']);

      const isBlockedPrivateHost = (hostname) => {
        const h = String(hostname || '').trim().toLowerCase();
        if (!h) return true;
        if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]' || h === '0.0.0.0') return true;
        if (h.startsWith('10.') || h.startsWith('192.168.') || h.startsWith('169.254.')) return true;
        if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
        return false;
      };

      const startRequest = (rawUrl, depth = 0) => {
        if (aborted) return;
        let parsedUrl;
        try {
          parsedUrl = new URL(rawUrl, apiOriginUrl.origin);
        } catch {
          this.activeDownloads.delete(safeId);
          cleanupTmp();
          reject(new Error('ვიდეოს URL არასწორია.'));
          return;
        }

        const isSameApiOrigin = allowedAuthOrigins.has(parsedUrl.origin);
        const isHttps = parsedUrl.protocol === 'https:';
        const isAllowedProtocol = isHttps || (parsedUrl.protocol === 'http:' && parsedUrl.origin === apiOriginUrl.origin);
        if (!isAllowedProtocol || (!isSameApiOrigin && isBlockedPrivateHost(parsedUrl.hostname))) {
          this.activeDownloads.delete(safeId);
          cleanupTmp();
          reject(new Error('ვიდეოს მისამართი არ არის დაშვებული უსაფრთხოების პოლიტიკით.'));
          return;
        }

        const transport = isHttps ? https : http;
        const headers = {
          Referer: `${apiOriginUrl.origin}/`,
          Origin: apiOriginUrl.origin,
          'User-Agent': 'UnarAiDesktop/1.0',
        };

        // Never leak user JWT/Cookie/DeviceId to third-party CDNs or cross-origin redirect targets
        if (isSameApiOrigin && payload.authToken) {
          headers.Authorization = `Bearer ${payload.authToken}`;
          headers.Cookie = `unarai_auth=${payload.authToken}`;
          if (payload.deviceId) {
            headers['X-Device-Id'] = String(payload.deviceId);
          }
        }

        currentReq = transport.get(
          {
            protocol: parsedUrl.protocol,
            hostname: parsedUrl.hostname,
            port: parsedUrl.port || (isHttps ? 443 : 80),
            path: `${parsedUrl.pathname}${parsedUrl.search}`,
            headers,
          },
          (res) => {
            const status = res.statusCode || 0;

            if ([301, 302, 303, 307, 308].includes(status) && res.headers.location && depth < 5) {
              res.resume();
              const nextUrl = new URL(res.headers.location, parsedUrl).toString();
              startRequest(nextUrl, depth + 1);
              return;
            }

            if (status < 200 || status >= 300) {
              res.resume();
              this.activeDownloads.delete(safeId);
              cleanupTmp();
              reject(new Error(`ვიდეოს ჩამოტვირთვა ვერ მოხერხდა (HTTP ${status}).`));
              return;
            }

            const totalBytes = Number(res.headers['content-length'] || 0);
            const contentType = String(res.headers['content-type'] || 'video/mp4').split(';')[0].trim();
            let downloadedBytes = 0;
            let lastEmit = 0;

            const cipher = crypto.createCipheriv('aes-256-ctr', key, iv);
            writeStream = fs.createWriteStream(tmpPath);

            res.on('data', (chunk) => {
              downloadedBytes += chunk.length;
              const now = Date.now();
              if (now - lastEmit >= 120 || (totalBytes > 0 && downloadedBytes >= totalBytes)) {
                lastEmit = now;
                const percent = totalBytes > 0 ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100)) : 0;
                onProgress?.({
                  lessonId: payload.lessonId,
                  percent,
                  downloadedBytes,
                  totalBytes,
                  status: 'downloading',
                });
              }
            });

            res.on('error', (err) => {
              this.activeDownloads.delete(safeId);
              cleanupTmp();
              reject(err);
            });

            writeStream.on('error', (err) => {
              this.activeDownloads.delete(safeId);
              cleanupTmp();
              reject(err);
            });

            writeStream.on('finish', () => {
              this.activeDownloads.delete(safeId);
              if (aborted) {
                cleanupTmp();
                reject(new Error('ჩამოტვირთვა გაუქმდა.'));
                return;
              }

              try {
                fs.renameSync(tmpPath, finalPath);
                const stats = fs.statSync(finalPath);
                const entry = {
                  lessonId: String(payload.lessonId),
                  safeId,
                  userId: payload.userId ? String(payload.userId) : null,
                  courseId: payload.courseId ? String(payload.courseId) : '',
                  courseTitle: payload.courseTitle || '',
                  lessonTitle: payload.lessonTitle || 'ლექცია',
                  durationMinutes: Number(payload.durationMinutes || 0),
                  thumbnailUrl: payload.thumbnailUrl || '',
                  mimeType: contentType.startsWith('video/') ? contentType : 'video/mp4',
                  sizeBytes: stats.size,
                  ivHex: iv.toString('hex'),
                  downloadedAt: new Date().toISOString(),
                };

                const index = this.readIndex();
                index[safeId] = entry;
                this.writeIndex(index);

                onProgress?.({
                  lessonId: payload.lessonId,
                  percent: 100,
                  downloadedBytes: stats.size,
                  totalBytes: stats.size,
                  status: 'completed',
                });

                resolve(entry);
              } catch (err) {
                cleanupTmp();
                reject(err);
              }
            });

            res.pipe(cipher).pipe(writeStream);
          }
        );

        currentReq.on('error', (err) => {
          this.activeDownloads.delete(safeId);
          cleanupTmp();
          if (!aborted) reject(err);
        });
      };

      startRequest(payload.videoUrl);
    });
  }

  /**
   * Creates an O(1) random-access AES-256-CTR decrypted stream for [start, end] inclusive.
   */
  createDecryptedRangeStream(entry, start, end) {
    const key = this.getMasterKey();
    const baseIv = Buffer.from(entry.ivHex, 'hex');
    const blockIndex = Math.floor(start / 16);
    const alignedStart = blockIndex * 16;
    const skipBytes = start - alignedStart;

    const counterIv = incrementCounter(baseIv, blockIndex);
    const decipher = crypto.createDecipheriv('aes-256-ctr', key, counterIv);
    const fileStream = fs.createReadStream(entry.filePath, { start: alignedStart, end });

    let remainingSkip = skipBytes;
    const trimmer = new Transform({
      transform(chunk, _encoding, callback) {
        if (remainingSkip > 0) {
          if (chunk.length <= remainingSkip) {
            remainingSkip -= chunk.length;
            callback();
            return;
          }
          const sliced = chunk.subarray(remainingSkip);
          remainingSkip = 0;
          callback(null, sliced);
          return;
        }
        callback(null, chunk);
      },
    });

    fileStream.on('error', (err) => trimmer.destroy(err));
    decipher.on('error', (err) => trimmer.destroy(err));
    trimmer.on('close', () => {
      fileStream.destroy();
      decipher.destroy();
    });

    return fileStream.pipe(decipher).pipe(trimmer);
  }
}

module.exports = {
  OfflineVideoManager,
  incrementCounter,
};
