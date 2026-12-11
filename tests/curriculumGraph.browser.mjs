import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { workspaceRows, workspaceUser } from './helpers/workspaceFixture.mjs'

const base = process.env.SETUP_BASE_URL || 'http://127.0.0.1:5181'
const browser = await chromium.launch({ executablePath: process.env.SETUP_BROWSER })
const route = '/mi-carrera'

async function mountFixture(width, height, hasTouch, extended = false) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch, reducedMotion: 'reduce' })
  const now = Date.now()
  const expiresAt = Math.floor(now / 1000) + 3600
  const tokenData = Buffer.from(JSON.stringify({ sub: workspaceUser.id, session_id: 'graph', exp: expiresAt, role: 'authenticated' })).toString('base64url')
  const session = {
    access_token: 'e30.' + tokenData + '.fixture', refresh_token: 'fixture',
    expires_at: expiresAt, expires_in: 3600, token_type: 'bearer', user: workspaceUser,
  }
  await context.addInitScript(({ session, now }) => {
    localStorage.setItem('sb-setup-fixture-auth-token', JSON.stringify(session))
    localStorage.setItem('sb-setup-fixture-auth-token:web-activity:v1:graph', JSON.stringify({ at: now }))
  }, { session, now })
  const rows = workspaceRows('ia', now)
  if (extended) {
    const catalogId = '33333333-3333-4333-8333-333333333333'
    const courses = Array.from({ length: 320 }, (_, index) => {
      const cycle = Math.floor(index / 32) + 1
      return {
        code: 'F' + index, name: 'Curso de prueba ' + index, credits: '3', cycle: String(cycle),
        type: 'curso', requirements: cycle === 1 ? 'Ninguno' : 'F' + (index - 32),
      }
    })
    rows.profiles = [{
      id: workspaceUser.id, institution_id: 'u-fixture', university_name: 'Universidad de prueba',
      carrera: catalogId, custom_curriculum_id: catalogId, curriculum_version: catalogId,
    }]
    rows.institution_rules = [{ grade_scale: { kind: 'numeric', min: 0, max: 20, passing: 10.5, decimals: 2, weighting: 'credits' } }]
    rows.custom_curricula = [{ id: catalogId, career_name: 'Ingeniería de prueba', rows: courses }]
    rows.progress = [{ done: [], plan: [] }]
    rows.course_status = []
    rows.grades = []
  }
  await context.route('https://setup-fixture.supabase.co/**', async request => {
    const path = new URL(request.request().url()).pathname
    const resource = path.split('/').at(-1)
    let data = path === '/auth/v1/user' ? workspaceUser : rows[resource] || []
    if (request.request().headers().accept?.includes('application/vnd.pgrst.object') && Array.isArray(data)) {
      data = data[0] ?? null
    }
    await request.fulfill({ json: data })
  })
  const page = await context.newPage()
  await page.goto(base + route)
  await page.getByRole('heading', { name: extended ? 'Ingeniería de prueba' : 'Ingeniería en Inteligencia Artificial' }).waitFor()
  const graph = page.getByRole('region', { name: 'Grafo de cursos por ciclo; desplaza para explorar' })
  await graph.waitFor()
  return { page, context, graph }
}

const counts = graph => graph.evaluate(el => ({
  nodes: el.querySelectorAll('.oc-node:not([hidden])').length,
  edges: el.querySelectorAll('.oc-edge:not([hidden])').length,
}))
const offset = graph => graph.evaluate(el => [el.scrollLeft, el.scrollTop])
const setOffset = (graph, left, top) => graph.evaluate((el, pos) => el.scrollTo(...pos), [left, top])
const isFocused = node => node.evaluate(el => el === document.activeElement)

try {
  const desktop = await mountFixture(1366, 768, false)
  const { page, graph } = desktop
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const baseline = await counts(graph)
  assert.deepEqual(baseline, { nodes: 69, edges: 45 })
  await page.getByLabel('Qué explorar').selectOption('noreq')
  assert(await graph.locator('.oc-node.is-available').count() > 0)
  assert(await page.getByLabel('Ocultar cursos fuera del filtro').isDisabled())
  assert.deepEqual(await counts(graph), baseline)
  await page.getByLabel('Qué explorar').selectOption('open')

  const search = page.getByLabel('Buscar curso en la malla')
  await search.fill('Cálculo')
  await setOffset(graph, 560, 240)
  await page.getByRole('button', { name: 'Acercar grafo' }).click()
  await page.getByRole('button', { name: 'Restablecer tamaño del grafo' }).getByText('115%').waitFor()
  const saved = await offset(graph)
  assert(saved[0] >= 600, 'zoom keeps the center instead of jumping to the search result')
  await page.getByRole('button', { name: 'Por ciclos' }).click()
  await page.getByRole('button', { name: 'Grafo completo' }).click()
  assert.deepEqual(await offset(graph), saved)
  await page.reload()
  await page.getByRole('button', { name: 'Restablecer tamaño del grafo' }).getByText('115%').waitFor()
  assert.equal(new URL(page.url()).pathname, route)
  assert.deepEqual(await offset(graph), saved)
  assert.deepEqual(await counts(graph), baseline)
  await page.locator('#nav [data-n="Inicio"]').click()
  await page.waitForURL('**/inicio')
  await page.goBack()
  await page.waitForURL('**/mi-carrera')
  await page.getByRole('button', { name: 'Restablecer tamaño del grafo' }).getByText('115%').waitFor()
  assert.deepEqual(await offset(graph), saved)

  await page.getByRole('button', { name: 'Ficha del curso', exact: true }).click()
  const picker = page.getByLabel('Curso de la ficha')
  await picker.selectOption('calc2')
  const sheet = page.getByRole('region', { name: 'Ficha de Cálculo II' })
  await sheet.waitFor()
  assert(await isFocused(sheet))
  await sheet.getByRole('button', { name: 'Cálculo I', exact: true }).click()
  const prerequisite = page.getByRole('region', { name: 'Ficha de Cálculo I' })
  await prerequisite.waitFor()
  await page.keyboard.press('Escape')
  assert(await isFocused(picker))
  assert.equal(await prerequisite.count(), 0)
  assert.deepEqual(errors, [])
  await desktop.context.close()

  const mobile = await mountFixture(360, 640, true, true)
  await mobile.graph.scrollIntoViewIfNeeded()
  const bounds = await mobile.graph.boundingBox()
  const client = await mobile.context.newCDPSession(mobile.page)
  const y = Math.min(490, Math.round(bounds.y + 120))
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 278, y }] })
  for (const x of [250, 210, 170, 125, 80]) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await mobile.page.waitForFunction(() => document.querySelector('.oc-scroller').scrollLeft > 40)
  const extended = { nodes: 320, edges: 288 }
  assert.deepEqual(await counts(mobile.graph), extended)
  await mobile.page.getByLabel('Qué explorar').selectOption('noreq')
  assert.equal(await mobile.graph.locator('.oc-node.is-available').count(), 32)
  assert.deepEqual(await counts(mobile.graph), extended)
  await mobile.context.close()
  console.log('PASS: graph topology, availability, centered zoom, reload and view persistence, keyboard focus, course links and native touch pan.')
} finally {
  await browser.close()
}
