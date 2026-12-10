// What the shared website serves (`node serve.mjs --site`, started by `npm run share`).
//
// Only what the Emusion page needs: the page, its stylesheet, the scripts it loads, the modules
// js/app.js imports (followed through their own imports), and the videos, posters, instrument
// samples and nature recordings under assets/. Everything else stays on this computer: the Live
// test page, the tests, the tools, the notes and the server itself. The list is read from the page
// and the modules when the server starts, so a new module is shared as soon as app.js imports it.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const MEDIA = /^assets\/(?:[\w-]+\/)*[\w.-]+\.(?:mp4|m4a|flac|jpg|json)$/;
const RELATIVE_IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]\.\/([\w-]+\.js)['"]/g;

// The modules reachable from `entry` (a path below `root`, such as 'js/app.js').
export function modulesOf(root, entry = 'js/app.js') {
  const seen = new Set();
  const visit = (rel) => {
    if (seen.has(rel)) return;
    seen.add(rel);
    const dir = rel.slice(0, rel.lastIndexOf('/') + 1);
    for (const m of readFileSync(join(root, rel), 'utf8').matchAll(RELATIVE_IMPORT)) visit(dir + m[1]);
  };
  visit(entry);
  return seen;
}

// A test for paths relative to `root`, written with forward slashes and no leading slash.
export function siteFiles(root) {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const fixed = new Set(['index.html', 'style.css']);
  for (const m of html.matchAll(/<script[^>]*\bsrc="([\w./-]+\.js)"/g)) {
    if (m[1].startsWith('js/')) for (const rel of modulesOf(root, m[1])) fixed.add(rel);
    else fixed.add(m[1]);
  }
  return (rel) => fixed.has(rel) || (MEDIA.test(rel) && !rel.split('/').some((part) => part.startsWith('.')));
}
