import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const app = new URL('../', import.meta.url);
const config = await readFile(new URL('windows/account.json', app), 'utf8').then(JSON.parse).catch(() => null);
const staticFiles = new Map([
  ['/tools.css', [new URL('tools.css', import.meta.url), 'text/css; charset=utf-8']],
  ['/preview.css', [new URL('preview.css', import.meta.url), 'text/css; charset=utf-8']],
  ['/assistant.js', [new URL('assistant.js', import.meta.url), 'text/javascript; charset=utf-8']],
  ['/preview.mjs', [new URL('preview.mjs', import.meta.url), 'text/javascript; charset=utf-8']],
  ['/tools.mjs', [new URL('tools.mjs', import.meta.url), 'text/javascript; charset=utf-8']],
  ['/account.mjs', [new URL('account.mjs', import.meta.url), 'text/javascript; charset=utf-8']],
  ['/curriculum.mjs', [new URL('curriculum.mjs', import.meta.url), 'text/javascript; charset=utf-8']],
  ['/calendar-model.mjs', [new URL('src/core/calendar/calendarModel.js', root), 'text/javascript; charset=utf-8']],
  ['/curriculum-markdown.mjs', [new URL('src/features/institutions/curriculumMarkdown.js', root), 'text/javascript; charset=utf-8']]
]);
for (const file of ['core.js', 'home.js', 'focus.js', 'preview.mjs', 'tools.mjs', 'assistant.js', 'curriculum.mjs', 'mascot.mjs', 'mascot.css', 'notes.mjs']) {
  const type = file.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8';
  staticFiles.set('/v8/' + file, [new URL('v8/' + file, import.meta.url), type]);
}
const catalogRoot = new URL('data/catalogs/esan/releases/', root);
const v8 = await readFile(new URL('v8/index.html', import.meta.url), 'utf8');
const html = (await readFile(new URL('lyra_campus_windows_11_v3.html', app), 'utf8'))
  .replace('</head>', '<link rel="stylesheet" href="/preview.css"><link rel="stylesheet" href="/tools.css"></head>')
  .replace('</body>', '<script type="module" src="/preview.mjs"></script></body>');

const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(([, source]) => "'sha256-" + createHash('sha256').update(source).digest('base64') + "'");
const supabaseOrigin = /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(config?.url ?? '') ? new URL(config.url).origin : '';
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': `default-src 'self'; script-src 'self' ${scripts.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' ${supabaseOrigin} https://api.open-meteo.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self' https://chatgpt.com`
};
const json = 'application/json; charset=utf-8';

function answer(req, res, status, type, body) {
  res.writeHead(status, { ...headers, 'Content-Type': type });
  res.end(req.method === 'HEAD' ? undefined : body);
}

createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) return answer(req, res, 405, 'text/plain', 'Método no disponible');
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (['/v8', '/v8/', '/v8/index.html'].includes(path)) return answer(req, res, 200, 'text/html; charset=utf-8', v8);
    if (path === '/' || path === '/index.html') return answer(req, res, 200, 'text/html; charset=utf-8', html);
    if (path === '/account-config') return answer(req, res, 200, json, JSON.stringify(supabaseOrigin ? { url: supabaseOrigin, key: config.key } : null));
    if (path === '/favicon.ico') return answer(req, res, 204, 'text/plain', '');
    if (staticFiles.has(path)) {
      const [file, type] = staticFiles.get(path);
      return answer(req, res, 200, type, await readFile(file));
    }
    const catalog = path.match(/^\/catalog\/([a-z0-9-]+)\/([a-zA-Z0-9_-]+)$/);
    if (catalog) {
      const [, career, revision] = catalog;
      const folder = new URL(career + '/', catalogRoot);
      const versions = revision === 'active' ? (await readdir(folder)).filter(file => /^source-[a-z0-9]+\.json$/.test(file)) : [revision + '.json'];
      if (versions.length === 1) return answer(req, res, 200, json, await readFile(new URL(versions[0], folder)));
    }
    return answer(req, res, 404, 'text/plain', 'Recurso no disponible');
  } catch (error) {
    return answer(req, res, error.code === 'ENOENT' ? 404 : 500, 'text/plain', 'Recurso no disponible');
  }
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
  console.log('Vista previa de Lyra disponible.');
});
