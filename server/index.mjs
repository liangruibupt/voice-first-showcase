import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { authHeaders, configured, synthesize } from './azure.mjs';
import { bridge } from './transcribe.mjs';
import { ask, manual, section } from './eda.mjs';
import { planPainting } from './paint.mjs';
import { drawCutout, planCast } from './storybook.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 5178);
// Loopback only: anyone who can reach this server spends your Azure quota.
const HOST = '127.0.0.1';
const ORIGINS = new Set([`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`]);
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
};
const VENDOR = { three: 'node_modules/three', 'pinyin-pro': 'node_modules/pinyin-pro' };

const json = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    if ((size += c.length) > 32_768) throw Object.assign(new Error('Request too large'), { status: 413 });
    chunks.push(c);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON'), { status: 400 });
  }
}

async function serveStatic(res, pathname) {
  let base = path.join(root, 'public');
  let rel = pathname;
  const vendor = pathname.match(/^\/vendor\/([^/]+)\/(.+)$/);
  if (vendor && VENDOR[vendor[1]]) {
    base = path.join(root, VENDOR[vendor[1]]);
    rel = vendor[2];
  }
  let file = path.join(base, rel);
  if (file !== base && !file.startsWith(base + path.sep)) return json(res, 403, { error: 'Forbidden' });
  try {
    if ((await stat(file)).isDirectory()) {
      if (!pathname.endsWith('/')) {
        res.writeHead(302, { location: pathname + '/' });
        return res.end();
      }
      file = path.join(file, 'index.html');
    }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(body);
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    json(res, 404, { error: 'Not found' });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (!HOSTS.has(req.headers.host)) return json(res, 403, { error: 'Bad host' });
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === 'POST') {
      if (!ORIGINS.has(req.headers.origin)) return json(res, 403, { error: 'Bad origin' });
      const body = await readJson(req);
      if (url.pathname === '/api/tts') {
        const pcm = await synthesize(String(body.text || ''), body.voice);
        res.writeHead(200, { 'content-type': 'application/octet-stream' });
        return res.end(pcm);
      }
      if (url.pathname === '/api/paint') return json(res, 200, await planPainting(body));
      if (url.pathname === '/api/storybook/cast') return json(res, 200, await planCast(body));
      if (url.pathname === '/api/storybook/draw') return await drawCutout(body, res);
      if (url.pathname === '/api/eda/ask') return await ask(body, res);
      return json(res, 404, { error: 'Not found' });
    }
    if (url.pathname === '/api/config') return json(res, 200, { live: configured() });
    if (url.pathname === '/api/eda/manual') return json(res, 200, manual);
    if (url.pathname === '/api/eda/section') {
      const s = section(url.searchParams.get('id'));
      return s ? json(res, 200, s) : json(res, 404, { error: 'Not found' });
    }
    await serveStatic(res, decodeURIComponent(url.pathname));
  } catch (e) {
    console.error(`${req.method} ${req.url}:`, e.message);
    if (res.headersSent) return res.end();
    json(res, e.status || 500, { error: e.message });
  }
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
server.on('upgrade', (req, socket, head) => {
  const ok = HOSTS.has(req.headers.host) && ORIGINS.has(req.headers.origin) && req.url.startsWith('/ws/transcribe');
  if (!ok) {
    socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => bridge(ws, new URL(req.url, 'http://x').searchParams.get('lang')));
});

server.listen(PORT, HOST, () => {
  if (configured()) authHeaders().catch((e) => console.error('Azure sign-in failed:', e.message));
  console.log(`Voice-first showcase → http://localhost:${PORT}  (${configured() ? 'live Azure model' : 'simulation mode: set AZURE_FOUNDRY_ENDPOINT'})`);
});
