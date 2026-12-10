import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const base = process.env.CLOUDFLARE_TEST_URL || 'http://127.0.0.1:8787'
const vercel = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))

async function redirect(path, status, location) {
  const response = await fetch(base + path, { redirect: 'manual' })
  assert.equal(response.status, status, path)
  assert.equal(response.headers.get('Location'), location, path)
}

// Host-specific redirects on the old Vercel domain must not run on Cloudflare.
for (const { source, destination, permanent, has } of vercel.redirects) {
  if (has?.some(condition => condition.type === 'host')) continue
  await redirect(source + '?campaign=test', permanent ? 308 : 307, destination + '?campaign=test')
}

for (const { source, destination } of vercel.rewrites) {
  const group = /^\/:page\(([^)]+)\)$/.exec(source)
  const paths = group ? group[1].split('|').map(page => '/' + page) : [source]
  const direct = await fetch(base + destination, { redirect: 'manual' })
  assert.equal(direct.status, 200, destination)
  const html = await direct.text()
  for (const path of paths) {
    const response = await fetch(base + path + '?returnTo=mi-carrera', { redirect: 'manual' })
    assert.equal(response.status, 200, path)
    assert.match(response.headers.get('Content-Type'), /text\/html/, path)
    assert.equal(await response.text(), html, path)
    await redirect(path + '/?returnTo=mi-carrera', 308, path + '?returnTo=mi-carrera')
  }
}

const head = await fetch(base + '/inicio', { method: 'HEAD' })
assert.equal(head.status, 200)
assert.equal(await head.text(), '')
for (const path of ['/juegos/geoduelo/index.html', '/favicon.svg']) {
  assert.equal((await fetch(base + path)).status, 200, path)
}
assert.equal((await fetch(base + '/ruta-inexistente')).status, 404)
assert.equal((await fetch(base + '/api/inexistente')).status, 404)

for (const { path, method, allow, denied, unsupported } of [
  { path: '/api/mailbox', method: 'POST', allow: 'POST', denied: { ok: false }, unsupported: { ok: false } },
  { path: '/api/communications', method: 'GET', allow: 'GET, POST', denied: { error: 'session' }, unsupported: { error: 'method' } },
]) {
  const unauthorized = await fetch(base + path, { method })
  assert.equal(unauthorized.status, 401)
  assert.equal(unauthorized.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await unauthorized.json(), denied)
  const disallowed = await fetch(base + path, { method: 'PUT' })
  assert.equal(disallowed.status, 405)
  assert.equal(disallowed.headers.get('Allow'), allow)
  assert.deepEqual(await disallowed.json(), unsupported)
}

const browser = await chromium.launch({ executablePath: process.env.SETUP_BROWSER, headless: true, args: ['--no-sandbox'] })
try {
  const page = await browser.newPage()
  const failures = []
  page.on('pageerror', error => failures.push(error.message))
  page.on('response', response => { if (response.status() >= 400) failures.push(response.url()) })
  await page.goto(base + '/promocional')
  const credits = page.locator('#credit-total')
  assert.equal(await credits.textContent(), '7')
  await page.getByRole('checkbox', { name: /Álgebra lineal/ }).check()
  assert.equal(await credits.textContent(), '11')
  await page.getByRole('link', { name: 'Abrir plataforma' }).click()
  await page.waitForURL(/\/login(?:\.html)?$/)
  assert.deepEqual(failures, [])
} finally {
  await browser.close()
}

console.log('PASS Cloudflare: Vercel routes, static assets, API responses and interactive promotional page')
