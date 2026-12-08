import { writeFile } from 'node:fs/promises';

const portal = new URL('https://l-esan.vercel.app/');
const output = new URL('../windows/account.json', import.meta.url);
const projectPattern = /https:\/\/[a-z0-9]+\.supabase\.co\/?/g;
const keyPattern = /sb_publishable_[A-Za-z0-9_-]+/g;

async function read(url) {
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`El portal respondió ${response.status}.`);
  return response.text();
}

let url = process.env.VITE_SUPABASE_URL;
let key = process.env.VITE_SUPABASE_ANON_KEY;
if (!url && !key) {
  const html = await read(new URL('mi-carrera', portal));
  const assets = [...new Set(html.match(/\/assets\/[A-Za-z0-9_.-]+\.js/g))];
  for (const asset of assets) {
    const source = await read(new URL(asset, portal));
    const projects = [...new Set(source.match(projectPattern))];
    const keys = [...new Set(source.match(keyPattern))];
    if (projects.length === 1 && keys.length === 1) {
      [url] = projects;
      [key] = keys;
      break;
    }
  }
}
if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url ?? '') || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key ?? ''))
  throw new Error('Usa la URL de Supabase y la clave pública sb_publishable del portal.');
const check = await fetch(new URL('/auth/v1/settings', url), {
  headers: { apikey: key }, redirect: 'error', signal: AbortSignal.timeout(12000)
});
if (!check.ok) throw new Error('El servidor de cuentas no aceptó la configuración pública.');
await check.body?.cancel();
await writeFile(output, JSON.stringify({ url, key }) + '\n');
console.log('Configuración pública de Lyra verificada.');
