#!/usr/bin/env node
// Shares Emusion from this computer: one HTTPS link that anyone can open, from any network, for
// as long as this runs.
//
//   npm run share          (in this folder; Ctrl+C stops sharing)
//
// It starts the server in site mode (only the Emusion page and its media, see site.mjs: not the
// Live test page, the tests or the tools), opens a Cloudflare quick tunnel to it, and keeps the
// computer from falling asleep while sharing. Nobody needs an account; the link is different every
// time. Needs cloudflared (brew install cloudflared) and the videos and sounds made with the tools
// in the README's "Run it". Viewers elsewhere get the 2K videos, about 10 Mbit/s each from this
// computer's upload.

import { spawn, spawnSync } from 'node:child_process';
import { Resolver } from 'node:dns';
import { connect } from 'node:net';
import { existsSync } from 'node:fs';
import { request } from 'node:https';
import { fileURLToPath } from 'node:url';
import { SCENES } from '../js/scenes.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT) || 8090;
const children = [];

function stop(code = 0) {
  for (const child of children) child.kill();
  process.exit(code);
}
process.on('SIGINT', () => { console.log('\nSharing stopped.'); stop(0); });
process.on('SIGTERM', () => stop(0));

if (spawnSync('cloudflared', ['--version']).error) {
  console.error('cloudflared is missing: brew install cloudflared');
  process.exit(1);
}
const missing = SCENES.filter((s) => !existsSync(`${root}assets/video/${s.video}-sd.mp4`) || !existsSync(`${root}assets/posters/${s.video}.jpg`));
if (missing.length === SCENES.length) {
  console.error('No videos yet: run tools/prepare-videos.sh first (see "Run it" in the README).');
  process.exit(1);
}
if (missing.length) console.warn(`Not ready, so these places will not play for viewers: ${missing.map((s) => s.id).join(', ')}`);
if (!existsSync(`${root}assets/ambience/manifest.json`)) console.warn('No nature recordings: viewers will not have the Sounds panel (node tools/prepare-ambience.mjs).');

// Lines a child prints, one at a time, with the last few kept for error messages.
function watch(child, onLine) {
  const tail = [];
  let rest = '';
  const take = (chunk) => {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop();
    for (const line of lines) {
      tail.push(line);
      if (tail.length > 12) tail.shift();
      onLine(line);
    }
  };
  child.stdout.on('data', take);
  child.stderr.on('data', take);
  return tail;
}

function exited(name, tail) {
  return (code) => {
    console.error(`\n${name} stopped (exit code ${code}). Its last lines:\n${tail.join('\n')}`);
    stop(1);
  };
}

// 1. The server, on this computer only.
const server = spawn(process.execPath, ['serve.mjs', '--site'], { cwd: root, env: { ...process.env, PORT: String(port) } });
children.push(server);
await new Promise((resolve) => {
  const tail = watch(server, (line) => { if (line.includes('being served')) resolve(); });
  server.on('exit', exited(`The server (port ${port}${port === 8090 ? '; another one may already be running' : ''})`, tail));
});

// 2. The tunnel: Cloudflare gives it a random https://….trycloudflare.com address. It reaches
// Cloudflare on port 7844 (UDP first, then TCP); some campus and office networks block that
// port, and then no link can work from that network.
// The tunnel first tries UDP (QUIC) and only later falls back to TCP (HTTP/2). Many networks block
// UDP but not TCP, so TCP is tested first and, when it gets through, used from the start.
const EDGES = ['region1.v2.argotunnel.com', 'region2.v2.argotunnel.com'];
const tcpOpen = (host) => new Promise((resolve) => {
  const socket = connect({ host, port: 7844, timeout: 5000 });
  socket.once('connect', () => { socket.destroy(); resolve(true); });
  socket.once('timeout', () => { socket.destroy(); resolve(false); });
  socket.once('error', () => resolve(false));
});
process.stdout.write('Opening the link');
const tcp = (await Promise.all(EDGES.map(tcpOpen))).some(Boolean);
const protocol = tcp ? ['--protocol', 'http2'] : [];
const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', ...protocol, '--url', `http://127.0.0.1:${port}`]);
children.push(tunnel);
const link = await new Promise((resolve) => {
  let address = null;
  let failures = 0;
  const tail = watch(tunnel, (line) => {
    const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(line);
    if (m) address = `${m[0]}/`;
    if (/Registered tunnel connection/.test(line) && address) resolve(address);
    if (/Failed to dial|failed to connect to the edge|Unable to establish connection/i.test(line)) {
      process.stdout.write('.');
      if (++failures === (tcp ? 8 : 5)) {
        console.error(`

${tcp
    ? 'The tunnel could not connect to Cloudflare, although TCP port 7844 answers. Its last lines:\n' + tail.join('\n')
    : `This network blocks the tunnel's way out to Cloudflare (port 7844, both TCP and UDP), so the
link cannot work from here. Share from another network (home Wi-Fi or a phone hotspot), or use
the Wi-Fi address from "node serve.mjs" for people in the same room.`}`);
        stop(1);
      }
    }
  });
  tunnel.on('exit', exited('The Cloudflare tunnel', tail));
});

// 3. Keep the computer awake while this runs (macOS; a closed laptop lid still sleeps).
if (process.platform === 'darwin') children.push(spawn('caffeinate', ['-is', '-w', String(process.pid)]));

// 4. Ask for the page through the link, as a viewer would. A brand-new address can take a few
// seconds to appear; Cloudflare's own resolver is asked, so a stale "not found" here does not count.
const resolver = new Resolver();
resolver.setServers(['1.1.1.1', '8.8.8.8']);
const viaCloudflare = (host, options, done) => resolver.resolve4(host, (err, ips) => {
  if (err) return done(err);
  return options.all ? done(null, ips.map((address) => ({ address, family: 4 }))) : done(null, ips[0], 4);
});
const answers = () => new Promise((resolve) => {
  const req = request(link, { method: 'HEAD', lookup: viaCloudflare, timeout: 5000 }, (res) => {
    res.resume();
    resolve(res.statusCode === 200);
  });
  req.on('timeout', () => req.destroy());
  req.on('error', () => resolve(false));
  req.end();
});
let answered = false;
for (const started = Date.now(); Date.now() - started < 60000; await new Promise((r) => setTimeout(r, 2000))) {
  if ((answered = await answers())) break;
  process.stdout.write('.');
}

console.log(`

  Emusion is shared at:

      ${link}
${answered ? '' : `
  (The tunnel is connected, but the page did not answer through it from here yet. Open the link
  in a browser to check before sending it.)
`}
  Anyone can open it, from any network. It works while this keeps running and this computer is
  awake and online; the link changes every time you share. Ctrl+C stops sharing.
`);
