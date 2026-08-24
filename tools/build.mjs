#!/usr/bin/env node
/**
 * Horizontal Rectangle — static site builder.
 *
 * Zero dependencies. Reads src/, writes site/.
 *   node tools/build.mjs            build once
 *   node tools/build.mjs --watch    rebuild on change
 *   node tools/build.mjs --serve    build, watch, and serve site/ on :4321
 *
 * A page is an HTML fragment in src/pages/ that starts with a `<!--meta ... -->`
 * block of `key: value` lines. Everything after it is dropped into
 * src/layout.html at {{content}}. Partials in src/partials/ are pulled in
 * with {{> name}}. {{base}} resolves to the relative path back to site root.
 */

import { readFileSync, writeFileSync, readdirSync, mkdirSync, cpSync, statSync, watch } from 'node:fs';
import { join, dirname, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const OUT = join(ROOT, 'site');

const read = (p) => readFileSync(p, 'utf8');

/** Split a `<!--meta key: value -->` block off the top of a page file. */
function parsePage(raw) {
  const m = raw.match(/^\s*<!--meta([\s\S]*?)-->\s*/);
  const meta = {};
  if (m) {
    for (const line of m[1].split('\n')) {
      const kv = line.match(/^\s*([a-zA-Z_]+)\s*:\s*(.*?)\s*$/);
      if (kv) meta[kv[1]] = kv[2];
    }
  }
  return { meta, body: m ? raw.slice(m[0].length) : raw };
}

function expandPartials(html, partials, depth = 0) {
  if (depth > 5) return html;
  const next = html.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => {
    if (!(name in partials)) throw new Error(`Unknown partial: ${name}`);
    return partials[name];
  });
  return next === html ? html : expandPartials(next, partials, depth + 1);
}

function build() {
  const layout = read(join(SRC, 'layout.html'));
  const partials = Object.fromEntries(
    readdirSync(join(SRC, 'partials'))
      .filter((f) => f.endsWith('.html'))
      .map((f) => [f.replace(/\.html$/, ''), read(join(SRC, 'partials', f))])
  );

  const pages = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) walk(p);
      else if (extname(entry.name) === '.html') pages.push(p);
    }
  };
  walk(join(SRC, 'pages'));

  for (const file of pages) {
    const rel = relative(join(SRC, 'pages'), file);
    const { meta, body } = parsePage(read(file));
    // Depth-aware root prefix, so the built site also works from file:// or a subpath.
    const depth = rel.split('/').length - 1;
    const base = depth === 0 ? './' : '../'.repeat(depth);

    const vars = {
      title: meta.title ?? 'Horizontal Rectangle',
      description: meta.description ?? '',
      theme: meta.theme ?? 'paper',
      page: meta.nav ?? '',
    };

    let html = layout.replace('{{content}}', () => body);
    html = expandPartials(html, partials);
    html = html.replace(/\{\{\s*([\w]+)\s*\}\}/g, (whole, key) => {
      if (key === 'base') return base;
      return key in vars ? vars[key] : '';
    });
    // Mark the current nav item.
    if (meta.nav) {
      html = html.replace(
        new RegExp(`(<a\\b[^>]*data-nav="${meta.nav}")`, 'g'),
        '$1 aria-current="page"'
      );
    }

    const dest = join(OUT, rel);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, html);
  }

  cpSync(join(SRC, 'assets'), join(OUT, 'assets'), { recursive: true });
  for (const extra of ['robots.txt']) {
    try {
      cpSync(join(SRC, extra), join(OUT, extra));
    } catch {}
  }
  console.log(`built ${pages.length} pages -> site/`);
}

const args = process.argv.slice(2);
build();

if (args.includes('--watch') || args.includes('--serve')) {
  let timer = null;
  watch(SRC, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        build();
      } catch (e) {
        console.error(e.message);
      }
    }, 80);
  });
  console.log('watching src/');
}

if (args.includes('--serve')) {
  const TYPES = {
    '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
    '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png',
    '.mp4': 'video/mp4', '.webm': 'video/webm', '.ico': 'image/x-icon',
    '.txt': 'text/plain', '.json': 'application/json', '.woff2': 'font/woff2',
  };
  const PORT = Number(process.env.PORT ?? 4321);
  createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    if (!extname(path)) path += '.html';
    const file = join(OUT, path);
    try {
      if (!file.startsWith(OUT) || !statSync(file).isFile()) throw new Error('not found');
      const type = TYPES[extname(file)] ?? 'application/octet-stream';
      const body = readFileSync(file);
      // Safari will not play a <video> served without byte-range support.
      const range = req.headers.range;
      if (range) {
        const m = /bytes=(\d*)-(\d*)/.exec(range);
        const start = m && m[1] ? Number(m[1]) : 0;
        const end = m && m[2] ? Number(m[2]) : body.length - 1;
        res.writeHead(206, {
          'content-type': type,
          'accept-ranges': 'bytes',
          'content-range': `bytes ${start}-${end}/${body.length}`,
          'content-length': end - start + 1,
        });
        res.end(body.subarray(start, end + 1));
        return;
      }
      res.writeHead(200, {
        'content-type': type,
        'accept-ranges': 'bytes',
        'content-length': body.length,
      });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/html' });
      res.end('<!doctype html><title>Not found</title><h1>404</h1>');
    }
  }).listen(PORT, () => console.log(`serving site/ -> http://localhost:${PORT}`));
}
