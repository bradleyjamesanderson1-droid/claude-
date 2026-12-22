// Pip companion server. Receives a state name, pushes it to open pages. Nothing else.
//   POST /state/<name>   from the Claude Code hooks
//   GET  /events         server-sent events
//   GET  /  /playground/ the pages
// Only the URL is used: request bodies are never read, and requests are never logged.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = '127.0.0.1';
const STATES = new Set(['idle', 'thinking', 'working', 'done', 'error']);
const DONE_MS = 4000; // done goes back to idle
const STALE_MS = 10 * 60 * 1000; // nothing heard for this long (e.g. the session was closed)
const ERROR_HOLD_MS = 400; // a "working" that overlaps an error arrived late or belongs to a parallel tool
const REPEAT_MS = 1000; // the same state again, e.g. from both the project hooks and the plugin
const PUBLIC = ['companion', 'playground', 'mascot'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

const root = fileURLToPath(new URL('..', import.meta.url));

export function createCompanionServer() {
  const clients = new Set();
  let state = 'idle';
  let changedAt = 0;
  let fallback;

  const frame = () => `data: ${state}\n\n`;

  function setState(next) {
    if (next === 'working' && state === 'error' && Date.now() - changedAt < ERROR_HOLD_MS) return;
    if (next === state && Date.now() - changedAt < REPEAT_MS) return;
    state = next;
    changedAt = Date.now();
    clearTimeout(fallback);
    if (state !== 'idle') {
      fallback = setTimeout(() => setState('idle'), state === 'done' ? DONE_MS : STALE_MS);
      fallback.unref();
    }
    for (const client of clients) client.write(frame());
  }

  const heartbeat = setInterval(() => { for (const c of clients) c.write(':\n\n'); }, 25000);
  heartbeat.unref();

  const server = createServer(async (req, res) => {
    const end = (status, body = '') => res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' }).end(body);
    const { port } = server.address() ?? {};
    const own = [`127.0.0.1:${port}`, `localhost:${port}`];

    // Refuse other websites: a foreign Host is DNS rebinding, a foreign Origin is a cross-site request.
    if (!own.includes(req.headers.host)) return end(403);
    if (req.headers.origin && !own.some((h) => req.headers.origin === `http://${h}`)) return end(403);

    const path = req.url.split('?')[0];

    if (req.method === 'POST') {
      const name = path.startsWith('/state/') ? path.slice(7) : '';
      if (!STATES.has(name)) return end(404);
      setState(name);
      return end(204);
    }
    if (req.method !== 'GET') return end(405);

    if (path === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.write(`retry: 2000\n${frame()}`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }

    if (path === '/') return res.writeHead(302, { location: '/companion/' }).end();
    const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
    const type = TYPES[extname(file)];
    if (!type || !PUBLIC.some((dir) => file.startsWith(join(root, dir) + sep))) return end(404, 'Not found');
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' }).end(body);
    } catch {
      end(404, 'Not found');
    }
  });

  server.on('close', () => { clearInterval(heartbeat); clearTimeout(fallback); });
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PIP_PORT) || 4747;
  const server = createCompanionServer();
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Pip may already be running; otherwise set PIP_PORT.` : e.message);
    process.exit(1);
  });
  server.listen(port, HOST, () => {
    console.log(`Companion   http://${HOST}:${port}/\nPlayground  http://${HOST}:${port}/playground/\nCtrl+C to stop`);
  });
}
