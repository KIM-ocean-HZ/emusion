#!/usr/bin/env node
// Serves Emusion to this computer, phones and headsets on the same Wi-Fi.
//
//   node serve.mjs          HTTPS on port 8443, with a self-signed certificate made on first run
//   node serve.mjs --http   plain HTTP on port 8080 (for this computer only, at http://localhost)
//   node serve.mjs --site   the shared website: plain HTTP on 127.0.0.1:8090 for the tunnel that
//                           `npm run share` opens, serving only the files in site.mjs
//
// Phones and headsets need HTTPS for motion sensors and VR. The certificate is self-signed, so
// each device warns once: choose "Advanced" and continue. Videos are served in ranges (206),
// which Safari needs to play them.

import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { createServer as createHttp } from 'node:http';
import { createServer as createHttps } from 'node:https';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteFiles } from './site.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const site = process.argv.includes('--site');
const useHttp = site || process.argv.includes('--http');
const port = Number(process.env.PORT) || (site ? 8090 : useHttp ? 8080 : 8443);
const shared = site ? siteFiles(root) : null;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
};

async function certificate() {
  const dir = join(root, '.cert');
  const key = join(dir, 'key.pem');
  const cert = join(dir, 'cert.pem');
  if (!existsSync(key) || !existsSync(cert)) {
    await mkdir(dir, { recursive: true });
    execFileSync('openssl', [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '30',
      '-subj', '/CN=video-room.local', '-keyout', key, '-out', cert,
    ], { stdio: 'ignore' });
  }
  return { key: await readFile(key), cert: await readFile(cert) };
}

async function handle(req, res) {
  if (site && req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, 'http://local').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(root, path));
  // Hidden files (.cert, .source…) are never served; only the part below the root is checked.
  const hidden = file.slice(root.length).split(sep).some((part) => part.startsWith('.') && part.length > 1);
  if (!file.startsWith(root) || hidden || (site && !shared(file.slice(root.length).split(sep).join('/')))) {
    res.writeHead(404).end('Not found');
    return;
  }
  let info;
  try {
    info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
  } catch {
    res.writeHead(404).end('Not found');
    return;
  }
  const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
  if (site) {
    // The footage is credited for a presentation, not published: keep the link out of search.
    headers['X-Robots-Tag'] = 'noindex, nofollow';
    headers['X-Content-Type-Options'] = 'nosniff';
    headers['Referrer-Policy'] = 'no-referrer';
    // Media does not change while sharing; the page and code may, so they are always revalidated.
    if (path.startsWith('/assets/')) headers['Cache-Control'] = 'public, max-age=3600';
  }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range) {
    let start = range[1] === '' ? info.size - Number(range[2]) : Number(range[1]);
    let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : info.size - 1;
    start = Math.max(0, start);
    end = Math.min(end, info.size - 1);
    if (start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end();
      return;
    }
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${info.size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { ...headers, 'Content-Length': info.size });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}

const server = useHttp ? createHttp(handle) : createHttps(await certificate(), handle);
// The site is only for the tunnel on this computer, so it does not listen on the network.
server.listen(port, site ? '127.0.0.1' : undefined, () => {
  const scheme = useHttp ? 'http' : 'https';
  console.log(`Emusion is being served${site ? ' (site mode, for the tunnel)' : ''}. Open one of these:`);
  console.log(`  ${scheme}://localhost:${port}/`);
  if (!useHttp) {
    for (const list of Object.values(networkInterfaces())) {
      for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  ${scheme}://${a.address}:${port}/`);
    }
  }
  console.log('Press Ctrl+C to stop.');
});
