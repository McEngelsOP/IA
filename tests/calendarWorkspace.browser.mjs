import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { addDays, todayLima } from '../src/core/calendar/calendarModel.js'
import { workspaceRows, workspaceUser } from './helpers/workspaceFixture.mjs'

const base = process.env.SETUP_BASE_URL || 'http://127.0.0.1:5181'
const browser = await chromium.launch({ executablePath: process.env.SETUP_BROWSER })
const today = todayLima()
const yesterday = addDays(today, -1)
const tomorrow = addDays(today, 1)

async function fixture(width, height, colorScheme) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce' })
  const now = Date.now()
  const expiresAt = Math.floor(now / 1000) + 3600
  const token = Buffer.from(JSON.stringify({ sub: workspaceUser.id, session_id: 'calendar', exp: expiresAt, role: 'authenticated' })).toString('base64url')
  const session = {
    access_token: 'e30.' + token + '.fixture', refresh_token: 'fixture',
    expires_at: expiresAt, expires_in: 3600, token_type: 'bearer', user: workspaceUser,
  }
  await context.addInitScript(({ session, now, colorScheme }) => {
    localStorage.setItem('lyra-theme', colorScheme)
    localStorage.setItem('sb-setup-fixture-auth-token', JSON.stringify(session))
    localStorage.setItem('sb-setup-fixture-auth-token:web-activity:v1:calendar', JSON.stringify({ at: now }))
  }, { session, now, colorScheme })
  const task = (id, title, due_date) => ({ id, title, due_date, student_id: workspaceUser.id, completed: false, course_id: null })
  const event = (id, title, date) => ({
    id, title, date, student_id: workspaceUser.id, description: '', color: 'gris', event_type: 'clase',
    start_time: '09:00', end_time: '10:00', location: 'Aula de prueba', repeat_rule: 'none',
  })
  const rows = {
    ...workspaceRows('ia', now),
    calendar_events: [event('today-event', 'Clase de hoy', today), event('tomorrow-event', 'Clase de mañana', tomorrow)],
    calendar_tasks: [{ ...task('later', 'Leer mañana', tomorrow), course_id: 'calc1' }, task('today', 'Práctica de hoy', today), task('early', 'Informe anterior', yesterday)],
  }
  const writes = [], errors = []
  await context.route('https://setup-fixture.supabase.co/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const resource = url.pathname.split('/').at(-1)
    let data = url.pathname === '/auth/v1/user' ? workspaceUser : rows[resource] || []
    if (['calendar_events', 'calendar_tasks'].includes(resource) && request.method() === 'PATCH') {
      const id = url.searchParams.get('id').slice(3)
      assert.equal(url.searchParams.get('student_id'), 'eq.' + workspaceUser.id)
      const fields = request.postDataJSON()
      writes.push({ resource, id, fields })
      rows[resource] = rows[resource].map(row => row.id === id ? { ...row, ...fields } : row)
      data = rows[resource].filter(row => row.id === id)
    }
    if (request.headers().accept?.includes('application/vnd.pgrst.object') && Array.isArray(data)) data = data[0] ?? null
    await route.fulfill({ json: data })
  })
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(base + '/mi-semestre')
  await page.getByRole('heading', { name: 'Tareas del día' }).waitFor()
  return { page, context, rows, writes, errors }
}

const isFocused = locator => locator.evaluate(el => el === document.activeElement)

try {
  for (const [width, height, theme] of [[1366, 768, 'light'], [360, 640, 'dark']]) {
    const { page, context, writes, errors } = await fixture(width, height, theme)
    const date = page.getByLabel('Ir a fecha')
    const taskTitles = () => page.locator('.sc-task > span > span').allTextContents()
    assert.deepEqual(await taskTitles(), ['Práctica de hoy'])

    await page.getByRole('button', { name: 'Semana', exact: true }).click()
    await page.getByRole('button', { name: 'Período anterior' }).click()
    assert.equal(await date.inputValue(), addDays(today, -7))
    await page.getByRole('button', { name: 'Hoy', exact: true }).click()
    await page.getByRole('button', { name: 'Mes', exact: true }).click()
    await page.getByRole('button', { name: 'Período siguiente' }).click()
    const nextMonth = new Date(today.slice(0, 7) + '-01T00:00:00Z')
    nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1)
    assert.equal(await date.inputValue(), nextMonth.toISOString().slice(0, 10))
    await page.getByRole('button', { name: 'Hoy', exact: true }).click()
    await page.getByRole('button', { name: 'Agenda', exact: true }).click()
    await page.getByRole('button', { name: 'Período siguiente' }).click()
    assert.equal(await date.inputValue(), tomorrow)
    assert.deepEqual(await taskTitles(), ['Leer mañana'])
    await page.getByRole('button', { name: 'Hoy', exact: true }).click()
    assert.equal(await date.inputValue(), today)

    await page.getByLabel('Todas las fechas').check()
    assert.deepEqual(await taskTitles(), ['Informe anterior', 'Práctica de hoy', 'Leer mañana'])
    assert.deepEqual(await page.locator('.sc-task time').evaluateAll(els => els.map(el => el.dateTime)), [yesterday, today, tomorrow])
    const edit = page.getByRole('button', { name: 'Editar tarea Leer mañana' })
    await edit.click()
    const taskEditor = page.getByRole('region', { name: 'Editar tarea' })
    await page.waitForFunction(() => {
      const field = document.querySelector('.sc-editor input')
      if (!field || field !== document.activeElement) return false
      const bounds = field.getBoundingClientRect()
      return bounds.top >= 0 && bounds.bottom <= innerHeight
    })
    await page.keyboard.press('Escape')
    await taskEditor.waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Editar tarea Leer mañana')
    assert(await isFocused(edit))
    assert.equal(writes.length, 0)
    await edit.click()
    await taskEditor.getByLabel('Fecha').fill(addDays(today, -2))
    await taskEditor.getByRole('button', { name: 'Guardar', exact: true }).click()
    await taskEditor.waitFor({ state: 'hidden' })
    assert.deepEqual(await taskTitles(), ['Leer mañana', 'Informe anterior', 'Práctica de hoy'])
    assert.equal(writes[0].fields.due_date, addDays(today, -2))
    assert.equal(writes[0].id, 'later')
    assert.equal(writes[0].fields.course_id, 'calc1')

    const agendaEvent = page.getByRole('region', { name: 'Agenda del día' }).getByRole('button', { name: /Clase de hoy/ })
    await agendaEvent.click()
    const eventEditor = page.getByRole('region', { name: 'Editar evento' })
    await eventEditor.getByLabel('Título').fill('Clase editada')
    await eventEditor.getByRole('button', { name: 'Guardar', exact: true }).click()
    await page.getByRole('region', { name: 'Agenda del día' }).getByRole('button', { name: /Clase editada/ }).waitFor()
    assert.equal(writes[1].fields.date, today)

    const excel = page.getByRole('button', { name: 'Importar horario de Excel' })
    await excel.click()
    await page.getByLabel('Excel del horario').waitFor()
    assert.equal(await excel.getAttribute('aria-expanded'), 'true')
    await excel.click()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.deepEqual(errors, [])
    await context.close()
  }
  console.log('PASS: calendar dates, chronological tasks, inline edit and focus restoration, owner-scoped fixture writes, Excel access, desktop/mobile.')
} finally {
  await browser.close()
}
