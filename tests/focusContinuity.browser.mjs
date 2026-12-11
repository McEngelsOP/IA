import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { workspaceRows, workspaceUser } from './helpers/workspaceFixture.mjs'

const base = process.env.SETUP_BASE_URL || 'http://127.0.0.1:5181'
const screenshots = process.env.FOCUS_SCREENSHOTS
if (screenshots) await mkdir(screenshots, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.SETUP_BROWSER })

async function exercise(width, height, colorScheme, authenticated) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce' })
  const now = Date.now()
  let session = null, endsAt = 0
  const actions = [], errors = []
  const rows = workspaceRows('ia', now)
  const snapshot = serverNow => session && {
    ...session,
    remaining_seconds: session.status === 'running'
      ? Math.ceil((endsAt - serverNow) / 1000) : session.remaining_seconds
  }

  try {
    if (authenticated) {
      const exp = Math.floor(now / 1000) + 3600
      const payload = Buffer.from(JSON.stringify({ sub: workspaceUser.id, session_id: 'focus', exp })).toString('base64url')
      const auth = { access_token: 'e30.' + payload + '.fixture', refresh_token: 'fixture', expires_at: exp, expires_in: 3600, token_type: 'bearer', user: workspaceUser }
      await context.addInitScript(({ auth, now }) => {
        localStorage.setItem('sb-setup-fixture-auth-token', JSON.stringify(auth))
        localStorage.setItem('sb-setup-fixture-auth-token:web-activity:v1:focus', JSON.stringify({ at: now }))
      }, { auth, now })
    }

    const page = await context.newPage()
    await context.route('https://setup-fixture.supabase.co/**', async route => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      const resource = path.split('/').at(-1)
      let data = path === '/auth/v1/user' ? workspaceUser : rows[resource] || []
      if (resource === 'focus_active_session' || resource === 'focus_session_snapshot') {
        data = snapshot(await page.evaluate(() => Date.now()))
      }
      if (resource === 'focus_daily_summary') data = { seconds: 0, completed_count: 0, interrupted_count: 0, sessions: [] }
      if (resource === 'start_focus_session') {
        const serverNow = await page.evaluate(() => Date.now())
        actions.push('start')
        const args = request.postDataJSON()
        assert.equal(args.cid, 'fis1')
        assert.equal(args.seconds, 1500)
        endsAt = serverNow + args.seconds * 1000
        session = { id: 'focus-fixture', course_id: args.cid, planned_seconds: args.seconds, method: args.chosen_method, clock_style: args.chosen_style, companion: args.chosen_pet, status: 'running' }
        data = snapshot(serverNow)
      }
      if (resource === 'update_focus_session') {
        const serverNow = await page.evaluate(() => Date.now())
        const { sid, action } = request.postDataJSON()
        assert.equal(sid, session.id)
        actions.push(action)
        const current = snapshot(serverNow)
        if (action === 'pause') session = { ...current, status: 'paused' }
        else {
          assert.equal(action, 'resume')
          endsAt = serverNow + current.remaining_seconds * 1000
          session = { ...current, status: 'running' }
        }
        data = snapshot(serverNow)
      }
      if (request.headers().accept?.includes('application/vnd.pgrst.object') && Array.isArray(data)) data = data[0] ?? null
      await route.fulfill({ json: data })
    })

    page.on('pageerror', error => errors.push(error.message))
    await page.clock.install({ time: now })
    await page.clock.pauseAt(now + 2000)
    async function navigate(name) {
      if (width <= 860) await page.locator('#trig').click()
      await page.locator('#nav').getByRole('button', { name, exact: true }).click()
    }

    await page.goto(base + '/mod-focus')
    await page.getByRole('button', { name: 'Comenzar', exact: true }).waitFor()
    await page.getByRole('button', { name: 'Pomodoro · 25 min', exact: true }).click()
    if (authenticated) await page.locator('#kcs').selectOption('fis1')
    await page.getByRole('button', { name: 'Comenzar', exact: true }).click()
    const timer = page.locator('#kt')
    const pause = page.getByRole('button', { name: 'Pausa', exact: true })
    const resume = page.getByRole('button', { name: 'Reanudar', exact: true })
    const evidence = `${screenshots}/${width}x${height}-${colorScheme}-${authenticated ? 'cuenta' : 'invitado'}`
    await pause.waitFor()
    assert.equal(await timer.innerText(), '25:00')
    if (screenshots) await page.screenshot({ path: `${evidence}.png`, animations: 'disabled' })

    await navigate('Inicio')
    await page.clock.runFor(4000)
    await navigate('Mod Focus')
    assert.equal(await timer.innerText(), '24:56')
    await pause.click()
    await resume.waitFor()
    await page.clock.runFor(12000)
    assert.equal(await timer.innerText(), '24:56')
    await resume.click()
    await pause.waitFor()
    await page.clock.runFor(3000)
    assert.equal(await timer.innerText(), '24:53')
    const nextTheme = colorScheme === 'dark' ? 'light' : 'dark'
    await page.locator('#act').click()
    const themeOption = page.getByRole('radio', { name: nextTheme === 'dark' ? 'Oscuro' : 'Claro', exact: true })
    assert.equal(await themeOption.getAttribute('aria-checked'), 'false')
    await themeOption.click()
    assert.equal(await page.locator('html').getAttribute('data-theme'), nextTheme)
    await page.keyboard.press('Escape')
    assert.equal(await timer.innerText(), '24:53')
    await page.clock.runFor(2000)
    assert.equal(await timer.innerText(), '24:51')
    if (screenshots) await page.screenshot({ path: `${evidence}-tema-${nextTheme}.png`, animations: 'disabled' })

    if (authenticated) {
      await pause.click()
      await resume.waitFor()
      await page.reload()
      await resume.waitFor()
      assert.equal(await timer.innerText(), '24:51')
      assert.match(await page.locator('#k-focus-label').innerText(), /^Física I · 25:00$/i)
      // Exercise the foreground refresh before advancing the resumed clock.
      const previousTimer = await timer.elementHandle()
      const snapshotResponse = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/focus_session_snapshot'))
      await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      await snapshotResponse
      await previousTimer.waitForElementState('hidden')
      await resume.click()
      await pause.waitFor()
      await page.clock.runFor(3000)
      assert.equal(await timer.innerText(), '24:48')
      if (screenshots) await page.screenshot({ path: `${evidence}-reanudado.png`, animations: 'disabled' })
    }
    assert.deepEqual(actions, authenticated ? ['start', 'pause', 'resume', 'pause', 'resume'] : [])
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

try {
  for (const [width, height] of [[1366, 768], [360, 640]]) {
    for (const theme of ['light', 'dark']) {
      await exercise(width, height, theme, false)
      await exercise(width, height, theme, true)
    }
  }
  console.log('PASS Focus continuity: navigation, theme switch, pause, authenticated reload and resume with an enrolled course.')
} finally {
  await browser.close()
}
