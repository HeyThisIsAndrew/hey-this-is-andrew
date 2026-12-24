/** Serves every built site at http://<site>.localhost:<port>/, each at its own root. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { PORT, SITES, TEST_TRACKERS, pagesOf } from './sites.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json',
};
const roots = new Map(SITES.map((site) => [site.name, path.join(site.dir, 'dist')]));
SITES.forEach(pagesOf); // stops here, with a clear message, when one is not built
const LIST = JSON.stringify(TEST_TRACKERS).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
const isFile = (file) => fs.existsSync(file) && fs.statSync(file).isFile();

http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const [name, tracked] = url.hostname.split('.');
  const root = roots.get(name);
  if (!root) return res.writeHead(url.pathname === '/' ? 200 : 404).end('ok');
  const file = path.join(root, path.normalize(decodeURIComponent(url.pathname)));
  const hit = [file, path.join(file, 'index.html'), `${file.replace(/\/$/, '')}.html`].find(isFile);
  const send = hit ?? path.join(root, '404.html');
  if (!isFile(send)) return res.writeHead(404).end();
  res.writeHead(hit ? 200 : 404, { 'content-type': TYPES[path.extname(send)] ?? 'application/octet-stream' });
  if (tracked !== 'tracked' || !send.endsWith('.html')) return fs.createReadStream(send).pipe(res);
  res.end(fs.readFileSync(send, 'utf8').replace(/data-trackers="[^"]*"/, () => `data-trackers="${LIST}"`));
}).listen(PORT);
