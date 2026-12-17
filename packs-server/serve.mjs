// Serves the built packs (PACKS_DIR, /srv/packs) on PORT (8080): /<subject>/manifest.json,
// /<subject>/pack.js or pack.json. The app's nginx proxies its /packs/ here. Always revalidated, so a rebuild
// shows on the next reload.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const served = resolve(process.env.PACKS_DIR ?? '/srv/packs');
const port = Number(process.env.PORT ?? 8080);
const TYPES = { '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json; charset=utf-8' };

createServer((request, response) => {
  let path;
  try {
    path = decodeURIComponent(new URL(request.url ?? '/', 'http://packs').pathname);
  } catch {
    path = '';
  }
  const file = resolve(join(served, path));
  let stat;
  try {
    stat = file.startsWith(served + sep) && (request.method === 'GET' || request.method === 'HEAD') ? statSync(file) : undefined;
  } catch {
    stat = undefined;
  }
  if (!stat?.isFile()) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('not found\n');
    return;
  }
  const etag = `"${stat.size.toString(16)}-${stat.mtimeMs.toString(16)}"`;
  const headers = { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag };
  if (request.headers['if-none-match'] === etag) {
    response.writeHead(304, headers).end();
    return;
  }
  response.writeHead(200, { ...headers, 'Content-Length': stat.size });
  if (request.method === 'HEAD') response.end();
  else createReadStream(file).pipe(response);
}).listen(port, () => console.log(`serving ${served} on :${port}`));
