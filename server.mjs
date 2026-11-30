import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  handleAnalyzeRequest,
  handleCapabilitiesRequest,
  handleSpeakRequest,
  handleTranscribeRequest,
} from './api/_lib/voiceProxy.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');
const DIST_DIR_REAL = fs.existsSync(DIST_DIR) ? fs.realpathSync(DIST_DIR) : DIST_DIR;
const PORT = Number(process.env.PORT) || 3000;

function loadOptionalEnvFile() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    // Optional .env missing or unreadable; continue with keyless mode
  }
}

loadOptionalEnvFile();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

const BASE_CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' https://images.unsplash.com data: blob:",
  "media-src 'self' blob:",
  "connect-src 'self' https://images.unsplash.com https://huggingface.co https://*.huggingface.co https://hf.co https://*.hf.co https://cdn-lfs.huggingface.co https://cdn-lfs.hf.co https://*.xethub.com https://cdn.jsdelivr.net",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

function isTrustworthyOrigin(req) {
  if (req.headers['x-forwarded-proto'] === 'https') return true;
  const host = String(req.headers.host || '').toLowerCase();
  return (
    host === 'localhost' ||
    host.startsWith('localhost:') ||
    host === '127.0.0.1' ||
    host.startsWith('127.0.0.1:') ||
    host === '[::1]' ||
    host.startsWith('[::1]:')
  );
}

function getLanUrls(port) {
  const urls = [];
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) {
        urls.push(`http://${entry.address}:${port}`);
      }
    }
  }
  return urls;
}

function buildSecurityHeaders(req) {
  const isHttps = req.headers['x-forwarded-proto'] === 'https';
  const headers = {
    'Content-Security-Policy': isHttps ? `${BASE_CSP}; upgrade-insecure-requests;` : `${BASE_CSP};`,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy':
      'camera=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), microphone=(self)',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Permitted-Cross-Domain-Policies': 'none',
    'Cache-Control': 'no-store',
  };

  if (isTrustworthyOrigin(req)) {
    headers['Cross-Origin-Opener-Policy'] = 'same-origin';
  }
  if (isHttps) {
    headers['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';
  }
  return headers;
}

function sendPlainError(res, req, statusCode, message, extraHeaders = {}) {
  res.writeHead(statusCode, {
    ...buildSecurityHeaders(req),
    'Content-Type': 'text/plain; charset=utf-8',
    ...extraHeaders,
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  res.end(message);
}

function isInsideDist(targetPath) {
  const rel = path.relative(DIST_DIR_REAL, targetPath);
  return rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

const server = http.createServer((req, res) => {
  const apiPath = (req.url || '/').split('?')[0].split('#')[0];
  if (apiPath === '/api/voice/capabilities') {
    void handleCapabilitiesRequest(req, res, buildSecurityHeaders(req));
    return;
  }
  if (apiPath === '/api/voice/transcribe') {
    void handleTranscribeRequest(req, res, buildSecurityHeaders(req));
    return;
  }
  if (apiPath === '/api/voice/analyze') {
    void handleAnalyzeRequest(req, res, buildSecurityHeaders(req));
    return;
  }
  if (apiPath === '/api/voice/speak') {
    void handleSpeakRequest(req, res, buildSecurityHeaders(req));
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendPlainError(res, req, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
    return;
  }

  let decodedPathname;
  try {
    const rawPath = (req.url || '/').split('?')[0].split('#')[0];
    decodedPathname = decodeURIComponent(rawPath);
  } catch {
    sendPlainError(res, req, 400, 'Bad Request');
    return;
  }

  if (decodedPathname.includes('\0') || decodedPathname.includes('\\')) {
    sendPlainError(res, req, 400, 'Bad Request');
    return;
  }

  const rawSegments = decodedPathname.split('/').filter(Boolean);
  if (rawSegments.some((seg) => seg === '..' || seg === '.' || seg.startsWith('.'))) {
    sendPlainError(res, req, 403, 'Forbidden');
    return;
  }

  const normalizedRel = path.posix
    .normalize(decodedPathname)
    .replace(/^(\.\.(\/|\\|$))+/, '')
    .replace(/^\/+/, '');

  const segments = normalizedRel.split('/').filter(Boolean);
  if (segments.some((seg) => seg.startsWith('.') || seg === '..')) {
    sendPlainError(res, req, 403, 'Forbidden');
    return;
  }

  const indexPath = path.join(DIST_DIR_REAL, 'index.html');
  let targetPath = normalizedRel ? path.join(DIST_DIR_REAL, normalizedRel) : indexPath;

  if (!isInsideDist(targetPath)) {
    sendPlainError(res, req, 403, 'Forbidden');
    return;
  }

  let existsAndFile = false;
  try {
    if (fs.existsSync(targetPath)) {
      const realTarget = fs.realpathSync(targetPath);
      if (!isInsideDist(realTarget)) {
        sendPlainError(res, req, 403, 'Forbidden');
        return;
      }
      if (fs.statSync(realTarget).isFile()) {
        targetPath = realTarget;
        existsAndFile = true;
      }
    }
  } catch {
    sendPlainError(res, req, 404, 'Not Found');
    return;
  }

  if (!existsAndFile) {
    // Only fall back to index.html for extensionless SPA routes; reject missing static assets
    if (path.extname(normalizedRel)) {
      sendPlainError(res, req, 404, 'Not Found');
      return;
    }
    targetPath = indexPath;
  }

  const ext = path.extname(targetPath).toLowerCase();
  res.writeHead(200, {
    ...buildSecurityHeaders(req),
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  const stream = fs.createReadStream(targetPath);
  stream.on('error', () => {
    if (!res.headersSent) {
      sendPlainError(res, req, 500, 'Internal Server Error');
    } else {
      res.destroy();
    }
  });
  stream.pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Rivaat web server running on all interfaces (port ${PORT}):`);
  console.log(`  - Local:   http://localhost:${PORT}`);
  for (const url of getLanUrls(PORT)) {
    console.log(`  - Network: ${url}  (share with friends on same Wi-Fi/LAN)`);
  }
});
