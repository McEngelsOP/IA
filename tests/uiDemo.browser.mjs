import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { demoOrigin, startDemo } from '../scripts/demo/server.mjs'

// Even if a reviewer has dev credentials configured, the demo must ignore them.
process.env.VITE_SUPABASE_URL = 'https://demo-isolation-test.example.invalid'
process.env.VITE_SUPABASE_ANON_KEY = 'must-not-reach-demo'
process.env.VITE_ENABLE_OFFLINE = 'true'
process.env.VITE_LEGACY_ROUTES = 'true'

const screenshots = process.env.WORKSPACE_SCREENSHOTS
if (screenshots) await mkdir(screenshots, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.SETUP_BROWSER })
const issues = []
let server

async function openReview(context, path, title, ready) {
  const page = context.pages()[0]
  await page.goto(demoOrigin + path)
  await page.waitForURL(url => url.origin === demoOrigin)
  await page.locator('#title').filter({ hasText: title }).waitFor()
  await page.getByText('Modo demo', { exact: true }).waitFor()
  await page.locator(ready).first().waitFor()
  assert.equal(await page.locator('#loginForm').count(), 0)
}

async function snapshot(page, name) {
  if (screenshots) await page.screenshot({ path: join(screenshots, `${name}.png`), animations: 'disabled' })
}

try {
  server = await startDemo()
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  context.on('request', request => {
    const url = new URL(request.url())
    if (url.origin !== demoOrigin || ['fetch', 'xhr'].includes(request.resourceType())) issues.push(request.url())
  })
  const page = await context.newPage()
  page.on('pageerror', error => issues.push(error.message))
  page.on('websocket', socket => {
    const url = new URL(socket.url())
    if (url.host !== new URL(demoOrigin).host) issues.push(url.host)
  })
  await openReview(context, '/', 'Inicio', '#h-tab-graficos')
  assert.equal(new URL(page.url()).pathname, '/inicio')
  await snapshot(page, 'demo-escritorio-claro')

  // Three reopens on the same tab and server, including old bookmarks and a deep link.
  await openReview(context, '/login', 'Inicio', '#h-tab-graficos')
  await openReview(context, '/login.html', 'Inicio', '#h-tab-graficos')
  await openReview(context, '/mi-carrera?revision=fixture', 'Mi carrera', '.oc-source')
  assert.equal(new URL(page.url()).search, '?revision=fixture')
  await page.reload()
  await page.locator('.oc-source').waitFor()
  await page.locator('#nav [data-n="Mi semestre"]').click()
  await page.locator('#nav [data-k=calendar]').click()
  await page.waitForURL('**/mi-semestre?revision=fixture')
  await page.locator('.sc-datebar').waitFor()
  await page.goBack()
  await page.waitForURL('**/mi-carrera?revision=fixture')
  await page.locator('.oc-source').waitFor()
  await page.goForward()
  await page.waitForURL('**/mi-semestre?revision=fixture')
  await page.locator('.sc-datebar').waitFor()

  await openReview(context, '/organizacion-calificaciones?revision=fixture', 'Calificaciones', '#semester-grades')
  await page.reload()
  await page.locator('#nav [data-k=grades][aria-current=page]').waitFor()
  await page.getByRole('button', { name: 'Cursos actuales', exact: true }).click()
  await page.waitForURL('**/organizacion-cursos?revision=fixture')
  await page.locator('.h-enrollment-list').waitFor()
  await page.goBack()
  await page.locator('#semester-grades').waitFor()
  await page.goForward()
  await page.locator('.h-enrollment-list').waitFor()
  await openReview(context, '/organizacion-cursos', 'Cursos actuales', '.h-enrollment-list')
  await page.reload()
  await page.locator('#nav [data-k=courses][aria-current=page]').waitFor()
  await openReview(context, '/pagina.html#view=Calendario%2FHorarios', 'Organización', '.sc-datebar')
  assert.equal(new URL(page.url()).pathname, '/mi-semestre')

  await openReview(context, '/organizacion-calificaciones?revision=directa', 'Calificaciones', '#semester-grades')
  await openReview(context, '/organizacion-cursos?revision=directa', 'Cursos actuales', '.h-enrollment-list')
  await page.reload()
  await page.locator('.h-enrollment-list').waitFor()
  await page.goBack()
  await page.waitForURL('**/organizacion-calificaciones?revision=directa')
  await page.locator('#semester-grades').waitFor()
  await page.goForward()
  await page.waitForURL('**/organizacion-cursos?revision=directa')
  await page.locator('.h-enrollment-list').waitFor()

  const isolation = await page.evaluate(async () => {
    const { getSupabaseClient } = await import('/scripts/demo/client.js')
    const client = getSupabaseClient()
    const write = await client.from('grades').upsert({ course_id: 'calc1', grade: 0 })
    const grade = await client.from('grades').select('grade').single()
    const access = await client.rpc('moderation_access')
    const { data: { session } } = await client.auth.getSession()
    return { write: write.status, grade: grade.data.grade, admin: access.data.admin,
      tokens: Object.keys(localStorage).filter(key => key.endsWith('-auth-token')), token: session.access_token ?? null,
      worker: navigator.serviceWorker.controller?.scriptURL ?? null }
  })
  assert.deepEqual(isolation, { write: 403, grade: 16, admin: false, tokens: [], token: null, worker: null })

  await page.setViewportSize({ width: 360, height: 640 })
  await openReview(context, '/mi-semestre', 'Organización', '.sc-datebar')
  await snapshot(page, 'demo-movil-claro')
  await page.locator('#trig').focus()
  await page.keyboard.press('Enter')
  await page.locator('#trig[aria-expanded="true"]').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('#trig[aria-expanded="false"]').waitFor()
  assert(await page.locator('#trig').evaluate(el => el === document.activeElement))
  await page.evaluate(() => localStorage.setItem('lyra-theme', 'dark'))
  await page.reload()
  await page.locator('html[data-theme="dark"]').waitFor()
  await page.locator('.sc-datebar').waitFor()
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await snapshot(page, 'demo-movil-oscuro')
  await page.setViewportSize({ width: 1366, height: 768 })
  await openReview(context, '/inicio', 'Inicio', '#h-tab-graficos')
  await snapshot(page, 'demo-escritorio-oscuro')

  assert.deepEqual(issues, [], 'demo UI must make no real API requests and raise no page errors')
  const csp = await page.evaluate(async () => {
    const violation = new Promise(resolve => document.addEventListener('securitypolicyviolation', event => resolve(event.effectiveDirective), { once: true }))
    await fetch('https://demo-isolation-test.example.invalid/probe').catch(() => {})
    return Promise.race([violation, new Promise(resolve => setTimeout(() => resolve('timeout'), 2000))])
  })
  assert.equal(csp, 'connect-src')
  assert.equal(await page.evaluate(() => fetch('/rest/v1/grades', { method: 'POST' }).then(res => res.status)), 405)
  assert.equal((await page.request.get('http://127.0.0.1:5174/inicio')).status(), 403)
  await context.close()
  await server.close()
  server = await startDemo({ guest: true })

  const guest = await browser.newContext()
  await guest.newPage()
  await openReview(guest, '/login', 'Inicio', 'a[href="./login"]')
  await guest.pages()[0].getByText('Tu recorrido empieza aquí', { exact: true }).waitFor()
  await guest.close()
  console.log('PASS UI demo: initial open + 3 reopens, deep links, history, reload, keyboard, desktop/mobile, light/dark, simulated student and guest, read-only data, no API traffic or credentials, isolated origin and CSP.')
} finally {
  await browser.close()
  await server?.close()
}
