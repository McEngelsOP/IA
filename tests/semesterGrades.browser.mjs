import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { GRADE_SCALES } from '../src/core/academic/grading.js'
import { workspaceRows, workspaceUser } from './helpers/workspaceFixture.mjs'

const base = process.env.SETUP_BASE_URL || 'http://127.0.0.1:5181'
const browser = await chromium.launch({ executablePath: process.env.SETUP_BROWSER })
const gradesPath = '/organizacion-calificaciones'
const scenarios = [
  { scale: GRADE_SCALES.twenty, width: 1366, height: 768, theme: 'light', initial: 16, next: '18', saved: 18, max: '20', minimum: '0', cap: '14' },
  { scale: GRADE_SCALES.hundred, width: 360, height: 640, theme: 'dark', initial: 80, next: '90', saved: 90, max: '100', minimum: '0', cap: '70' },
  { scale: GRADE_SCALES.letters, width: 360, height: 640, theme: 'light', initial: 3, next: 'A', saved: 4, max: 'A', minimum: 'F', cap: '2.80 / 4' },
]
scenarios.push(...['light', 'dark'].map(theme => ({ ...scenarios[0], width: 320, height: 600, theme })))

async function fixture({ scale, width, height, theme, initial }) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: 'reduce' })
  const now = Date.now()
  const expiresAt = Math.floor(now / 1000) + 3600
  const token = Buffer.from(JSON.stringify({ sub: workspaceUser.id, session_id: 'grades', exp: expiresAt, role: 'authenticated' })).toString('base64url')
  const session = {
    access_token: 'e30.' + token + '.fixture', refresh_token: 'fixture', expires_at: expiresAt,
    expires_in: 3600, token_type: 'bearer', user: workspaceUser,
  }
  await context.addInitScript(({ session, now, theme }) => {
    localStorage.setItem('lyra-theme', theme)
    localStorage.setItem('sb-setup-fixture-auth-token', JSON.stringify(session))
    localStorage.setItem('sb-setup-fixture-auth-token:web-activity:v1:grades', JSON.stringify({ at: now }))
  }, { session, now, theme })
  const rows = workspaceRows('ia', now)
  rows.grades = [{ course_id: 'calc1', grade: initial }]
  rows.institution_rules = [{ grade_scale: scale }]
  let preferences = {}
  const writes = [], errors = []
  await context.route('https://setup-fixture.supabase.co/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const resource = url.pathname.split('/').at(-1)
    let data = url.pathname === '/auth/v1/user' ? workspaceUser : rows[resource] || []
    if (resource === 'student_preferences') data = [{ values: preferences }]
    if (resource === 'save_lyra_preferences') {
      preferences = { ...preferences, ...request.postDataJSON().p_patch }
      data = { values: preferences }
    }
    if (resource === 'grades' && request.method() === 'POST') {
      const grade = request.postDataJSON()
      assert.equal(grade.student_id, workspaceUser.id)
      assert.equal(grade.course_id, 'calc1')
      writes.push(grade)
      rows.grades = [{ course_id: grade.course_id, grade: grade.grade }]
      data = rows.grades
    }
    if (request.headers().accept?.includes('application/vnd.pgrst.object') && Array.isArray(data)) data = data[0] ?? null
    await route.fulfill({ json: data })
  })
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(base + gradesPath)
  await page.locator('#semester-grades .rh').waitFor()
  return { context, page, writes, errors }
}

try {
  for (const scenario of scenarios) {
    const { context, page, writes, errors } = await fixture(scenario)
    try {
      const grades = page.locator('#semester-grades')
      assert.match(await grades.locator('.ns').innerText(), new RegExp('Ponderado\\s+' + scenario.initial))
      await grades.getByRole('button', { name: 'Ver cursos actuales' }).click()
      await page.waitForURL('**/organizacion-cursos')
      assert.match(await page.locator('.h-enrollment-list').innerText(), /Física I/)
      await page.getByRole('button', { name: 'Ver calificaciones' }).click()
      await page.waitForURL('**/organizacion-calificaciones')

      await grades.getByRole('button', { name: 'Editar notas', exact: true }).click()
      const registered = grades.getByLabel('Nota de Cálculo I', { exact: true })
      await registered.waitFor()
      assert.equal(await registered.getAttribute('inputmode'), scenario.scale.kind === 'letters' ? 'text' : 'decimal')
      assert.equal(await grades.getByLabel('Nota de Física I', { exact: true }).count(), 0)
      await registered.fill(scenario.next)
      const save = grades.getByRole('button', { name: 'Guardar nota de Cálculo I', exact: true })
      const confirmation = grades.locator('.org-grades-status')
      const liveRegion = await confirmation.elementHandle()
      assert.equal(await confirmation.getAttribute('role'), 'status')
      await save.click()
      await confirmation.getByText('Nota guardada', { exact: true }).waitFor()
      assert(await save.evaluate(button => button === document.activeElement), 'saving must preserve focus')
      const diagnosticButton = grades.getByRole('button', { name: 'Diagnóstico', exact: true })
      await diagnosticButton.click()
      assert.equal(await diagnosticButton.getAttribute('aria-pressed'), 'true')
      assert(await diagnosticButton.evaluate(button => button === document.activeElement), 'the selector must retain focus')
      assert(await confirmation.evaluate((element, original) => element === original, liveRegion), 'the live region must survive view changes')
      await liveRegion.dispose()
      await confirmation.getByText('Nota guardada', { exact: true }).waitFor()
      assert.equal(await page.locator('#toast').getByText('Nota guardada', { exact: true }).count(), 0)
      const [notice, title, selector] = await Promise.all([
        confirmation.boundingBox(), grades.locator('.rh .bt').boundingBox(), grades.locator('.seg2').boundingBox(),
      ])
      assert(notice.height > 0 && notice.y >= 0 && notice.y + notice.height <= scenario.height, 'confirmation must be visible in the viewport')
      assert(notice.y >= Math.max(title.y + title.height, selector.y + selector.height), 'confirmation must sit below the title and selector')
      assert.equal(new URL(page.url()).pathname, gradesPath)
      assert.deepEqual(writes.map(row => row.grade), [scenario.saved])
      await grades.getByRole('button', { name: 'Mis notas', exact: true }).click()
      assert.match(await grades.locator('.ns').innerText(), new RegExp('Ponderado\\s+' + scenario.saved))

      await diagnosticButton.click()
      const target = grades.getByLabel('Nota que buscas')
      await target.fill(scenario.max)
      await grades.locator('.dg .ds').first().fill(scenario.minimum)
      const diagnosis = grades.locator('.dres').first()
      assert((await diagnosis.innerText()).includes('llegarías a ' + scenario.cap))
      await target.fill(scenario.minimum)
      await diagnosis.getByText('Mínimo asegurado.').waitFor()
      await page.reload()
      await grades.getByRole('button', { name: 'Diagnóstico', exact: true }).click()
      assert.equal(await target.inputValue(), scenario.minimum)
      assert.equal(await grades.locator('.dg .ds').first().inputValue(), scenario.minimum)
      assert.deepEqual(writes.map(row => row.grade), [scenario.saved], 'practice notes must never write grades')
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  }
  console.log('PASS: organization grades and current courses; save focus and confirmation at 320×600 and 360×640 in both themes, grade ownership, numeric and letter scales, zero targets, simulation isolation and reload.')
} finally { await browser.close() }
