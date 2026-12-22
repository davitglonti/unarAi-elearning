const http = require('http');
const https = require('https');
const net = require('net');
const tls = require('tls');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PREFERRED_PORTS = [47821, 47822, 47823, 47824, 47825, 0];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.pdf': 'application/pdf',
};

const PROXY_PREFIXES = ['/api', '/uploads', '/swagger'];

function shouldProxy(urlPath) {
  return PROXY_PREFIXES.some(
    (prefix) => urlPath === prefix || urlPath.startsWith(`${prefix}/`) || urlPath.startsWith(`${prefix}?`)
  );
}

function rewriteSetCookie(cookieHeader) {
  if (!cookieHeader) return cookieHeader;
  const rewriteOne = (cookie) =>
    cookie
      .replace(/;\s*Domain=[^;]+/gi, '')
      .replace(/;\s*Secure/gi, '')
      .replace(/;\s*SameSite=None/gi, '; SameSite=Lax');

  return Array.isArray(cookieHeader) ? cookieHeader.map(rewriteOne) : rewriteOne(cookieHeader);
}

function timingSafeTokenMatch(expected, actual) {
  if (!expected || !actual || typeof expected !== 'string' || typeof actual !== 'string') {
    return false;
  }
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(actual, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isAllowedOfflineOrigin(origin) {
  if (!origin) return false;
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin) || /^https:\/\/([a-z0-9-]+\.)?unarai\.com$/i.test(origin);
}

function proxyRequest(req, res, apiTarget, overrideUrl = null, redirectDepth = 0, initialOrigin = null) {
  let targetUrl;
  let trustedOrigin;
  try {
    targetUrl = new URL(overrideUrl || req.url, apiTarget);
    trustedOrigin = initialOrigin || new URL(apiTarget).origin;
  } catch {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ message: 'Invalid API proxy target URL.' }));
    return;
  }

  const isHttps = targetUrl.protocol === 'https:';
  const transport = isHttps ? https : http;
  const method = req.method || 'GET';
  const isCrossOriginRedirect = redirectDepth > 0 && targetUrl.origin !== trustedOrigin;

  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) {
    const lower = k.toLowerCase();
    if (lower === 'content-security-policy') continue;
    // Strip credentials on cross-origin redirects so JWT / session cookies never leak to third parties
    if (isCrossOriginRedirect && (lower === 'authorization' || lower === 'cookie' || lower === 'proxy-authorization')) {
      continue;
    }
    headers[k] = v;
  }

  headers.host = targetUrl.host;
  headers.origin = targetUrl.origin;
  headers.referer = `${targetUrl.origin}/`;

  // On redirect hops or GET/HEAD, strip body headers so upstream never waits for a body
  if (redirectDepth > 0 || method === 'GET' || method === 'HEAD') {
    delete headers['content-length'];
    delete headers['transfer-encoding'];
  }

  const proxyReq = transport.request(
    {
      protocol: targetUrl.protocol,
      hostname: targetUrl.hostname,
      port: targetUrl.port || (isHttps ? 443 : 80),
      path: `${targetUrl.pathname}${targetUrl.search}`,
      method,
      headers,
    },
    (proxyRes) => {
      const status = proxyRes.statusCode || 502;

      // Follow 301/302/303/307/308 redirects cleanly for GET/HEAD without re-piping consumed req
      if (
        (method === 'GET' || method === 'HEAD') &&
        [301, 302, 303, 307, 308].includes(status) &&
        proxyRes.headers.location &&
        redirectDepth < 5
      ) {
        proxyRes.resume();
        try {
          const nextUrl = new URL(proxyRes.headers.location, targetUrl);
          proxyRequest(
            req,
            res,
            nextUrl.origin,
            `${nextUrl.pathname}${nextUrl.search}`,
            redirectDepth + 1,
            trustedOrigin
          );
          return;
        } catch {
          // fall through to normal response
        }
      }

      const responseHeaders = { ...proxyRes.headers };
      if (responseHeaders['set-cookie']) {
        responseHeaders['set-cookie'] = rewriteSetCookie(responseHeaders['set-cookie']);
      }
      res.writeHead(status, responseHeaders);
      proxyRes.pipe(res, { end: true });
    }
  );

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          message: 'სერვერთან კავშირი ვერ დამყარდა. შეამოწმეთ ინტერნეტი ან API სერვერი.',
          detail: err.message,
        })
      );
    }
  });

  res.on('close', () => {
    if (!res.writableEnded) {
      proxyReq.destroy();
    }
  });

  if (redirectDepth > 0 || method === 'GET' || method === 'HEAD') {
    proxyReq.end();
  } else {
    req.pipe(proxyReq, { end: true });
  }
}

/**
 * Proxies WebSocket upgrade requests (e.g. UnarHire live voice interviews) to apiTarget.
 */
function proxyWebSocketUpgrade(req, clientSocket, head, apiTarget) {
  let targetUrl;
  try {
    targetUrl = new URL(req.url || '/', apiTarget);
  } catch {
    clientSocket.destroy();
    return;
  }

  const isHttps = targetUrl.protocol === 'https:';
  const port = Number(targetUrl.port || (isHttps ? 443 : 80));
  const connectOpts = {
    host: targetUrl.hostname,
    port,
    ...(isHttps ? { servername: targetUrl.hostname } : {}),
  };

  const upstream = isHttps ? tls.connect(connectOpts) : net.connect(connectOpts);

  const cleanup = () => {
    if (!clientSocket.destroyed) clientSocket.destroy();
    if (!upstream.destroyed) upstream.destroy();
  };

  upstream.on('error', cleanup);
  clientSocket.on('error', cleanup);
  upstream.on('close', () => {
    if (!clientSocket.destroyed) clientSocket.end();
  });
  clientSocket.on('close', () => {
    if (!upstream.destroyed) upstream.end();
  });

  upstream.on(isHttps ? 'secureConnect' : 'connect', () => {
    const reqHeaders = { ...req.headers };
    reqHeaders.host = targetUrl.host;
    reqHeaders.origin = targetUrl.origin;

    let rawRequest = `${req.method || 'GET'} ${targetUrl.pathname}${targetUrl.search} HTTP/1.1\r\n`;
    for (const [k, v] of Object.entries(reqHeaders)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) {
        for (const item of v) rawRequest += `${k}: ${item}\r\n`;
      } else {
        rawRequest += `${k}: ${v}\r\n`;
      }
    }
    rawRequest += '\r\n';

    upstream.write(rawRequest);
    if (head && head.length > 0) {
      upstream.write(head);
    }

    upstream.pipe(clientSocket);
    clientSocket.pipe(upstream);
  });
}

function serveStaticFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl =
    ext === '.html' || ext === '.webmanifest'
      ? 'no-cache, no-store, must-revalidate'
      : 'public, max-age=31536000, immutable';

  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(filePath).pipe(res);
}

function serveOfflineVideo(req, res, parsedUrl, offlineManager, streamToken) {
  const origin = req.headers.origin || '';
  const corsHeaders = isAllowedOfflineOrigin(origin)
    ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
    : {};

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      ...corsHeaders,
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Range',
    });
    res.end();
    return;
  }

  // Verify per-session secret token so other local processes/browser tabs cannot download decrypted videos
  const providedToken = parsedUrl.searchParams.get('token') || '';
  if (!timingSafeTokenMatch(streamToken, providedToken)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', ...corsHeaders });
    res.end('Forbidden');
    return;
  }

  const lessonId = decodeURIComponent(parsedUrl.pathname.replace(/^\/desktop-offline\/stream\//, '').split('/')[0] || '');
  const entry = offlineManager?.getEntry?.(lessonId);
  if (!entry) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...corsHeaders });
    res.end('Offline video not found.');
    return;
  }

  const totalSize = entry.sizeBytes;
  const contentType = entry.mimeType || 'video/mp4';
  const rangeHeader = req.headers.range;

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${totalSize}`, ...corsHeaders });
      res.end();
      return;
    }

    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Math.min(totalSize - 1, Number(match[2])) : totalSize - 1;

    if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalSize) {
      res.writeHead(416, { 'Content-Range': `bytes */${totalSize}`, ...corsHeaders });
      res.end();
      return;
    }

    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${totalSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
      ...corsHeaders,
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = offlineManager.createDecryptedRangeStream(entry, start, end);
    res.on('close', () => stream.destroy());
    stream.on('error', () => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
    stream.pipe(res);
    return;
  }

  res.writeHead(200, {
    'Accept-Ranges': 'bytes',
    'Content-Length': totalSize,
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    ...corsHeaders,
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = offlineManager.createDecryptedRangeStream(entry, 0, Math.max(0, totalSize - 1));
  res.on('close', () => stream.destroy());
  stream.on('error', () => {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
  stream.pipe(res);
}

function listenOnPreferredPort(server, ports) {
  return new Promise((resolve, reject) => {
    let idx = 0;

    const tryNext = () => {
      const port = ports[idx++];
      const onError = (err) => {
        server.removeListener('listening', onListening);
        if (err.code === 'EADDRINUSE' && idx < ports.length) {
          tryNext();
        } else {
          reject(err);
        }
      };
      const onListening = () => {
        server.removeListener('error', onError);
        const address = server.address();
        resolve(typeof address === 'object' && address ? address.port : port);
      };

      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, '127.0.0.1');
    };

    tryNext();
  });
}

/**
 * Starts an embedded localhost HTTP/WS server on a stable port that serves:
 * - Token-protected AES-256-CTR decrypted offline video streams (/desktop-offline/stream/:id?token=...)
 * - Bundled React `web-dist/` with SPA fallback (when serveWebDist is true)
 * - Same-origin HTTP & WebSocket proxying for `/api`, `/uploads`, `/swagger`
 */
async function startLocalServer({ webDistDir, apiTarget, offlineManager = null, serveWebDist = true }) {
  const resolvedRoot = webDistDir ? path.resolve(webDistDir) : null;
  const indexHtmlPath = resolvedRoot ? path.join(resolvedRoot, 'index.html') : null;
  const streamToken = crypto.randomBytes(32).toString('hex');
  let boundPort = 0;

  const isValidLocalHost = (req) => {
    const host = String(req.headers.host || '').trim().toLowerCase();
    return boundPort > 0 && host === `127.0.0.1:${boundPort}`;
  };

  const isValidLocalOrigin = (req, { requireOrigin = false } = {}) => {
    const origin = String(req.headers.origin || '').trim().toLowerCase();
    if (!origin) return !requireOrigin;
    return boundPort > 0 && origin === `http://127.0.0.1:${boundPort}`;
  };

  const server = http.createServer((req, res) => {
    // DNS rebinding protection: only accept exact 127.0.0.1:<port> Host header
    if (!isValidLocalHost(req)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden: invalid host');
      return;
    }

    const rawUrl = req.url || '/';

    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl, 'http://127.0.0.1');
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    if (parsedUrl.pathname.startsWith('/desktop-offline/stream/')) {
      serveOfflineVideo(req, res, parsedUrl, offlineManager, streamToken);
      return;
    }

    if (!serveWebDist) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    if (shouldProxy(rawUrl)) {
      const fetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
      if (!isValidLocalOrigin(req, { requireOrigin: false }) || fetchSite === 'cross-site') {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ message: 'Forbidden: untrusted origin' }));
        return;
      }
      proxyRequest(req, res, apiTarget);
      return;
    }

    let pathname = '/';
    try {
      pathname = decodeURIComponent(parsedUrl.pathname);
    } catch {
      pathname = '/';
    }

    const safeRelative = pathname.replace(/^\/+/, '');
    const candidatePath = path.resolve(resolvedRoot, safeRelative);

    // Guard against path traversal
    if (!candidatePath.startsWith(resolvedRoot)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.stat(candidatePath, (err, stats) => {
      if (!err && stats.isFile()) {
        serveStaticFile(candidatePath, res);
        return;
      }

      // Do NOT return index.html for missing static assets
      const ext = path.extname(pathname).toLowerCase();
      if (ext && MIME_TYPES[ext] && ext !== '.html') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }

      // SPA fallback for client-side clean routes
      if (indexHtmlPath && fs.existsSync(indexHtmlPath)) {
        serveStaticFile(indexHtmlPath, res);
        return;
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('UnarAi desktop bundle not found.');
    });
  });

  // Proxy WebSocket upgrades (/api/...) with strict Host & Origin validation (prevents CSWSH & DNS rebinding)
  server.on('upgrade', (req, socket, head) => {
    if (
      serveWebDist &&
      shouldProxy(req.url || '') &&
      isValidLocalHost(req) &&
      isValidLocalOrigin(req, { requireOrigin: true })
    ) {
      proxyWebSocketUpgrade(req, socket, head, apiTarget);
    } else {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
    }
  });

  const port = await listenOnPreferredPort(server, PREFERRED_PORTS);
  boundPort = port;
  return {
    server,
    port,
    streamToken,
    url: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise((resClose) => {
        server.close(() => resClose());
      }),
  };
}

module.exports = {
  startLocalServer,
};
