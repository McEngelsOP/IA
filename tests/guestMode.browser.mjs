import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mockPortalSession } from './fixtures/portalSession.mjs'

const base = process.env.SETUP_BASE_URL || 'http://127.0.0.1:5181'
const browser = await chromium.launch({ headless: true, executablePath: process.env.SETUP_BROWSER, args: ['--no-sandbox'] })
const errors = []
async function signIn(page) {
  await page.locator('#studentCode').fill('25100000')
  await page.locator('#password').fill('fixture-password')
  await page.locator('#loginForm [type=submit]').click()
}
async function profile(page, action) {
  await page.locator('#act').click()
  await page.locator('#menu').getByRole('menuitem', { name: action, exact: true }).waitFor()
  if (action === 'Iniciar sesión') assert.equal(await page.locator('#menu button').count(), 3)
  return page.locator('#menu')
}
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    page.on('pageerror', e => errors.push(e.message))
    const { reads } = await mockPortalSession(page)
    const mobile = width < 860
    await page.goto(base + '/')
    await page.waitForURL('**/inicio')
    await page.getByRole('button', { name: 'Explorar la malla' }).waitFor()
    assert.equal(await page.locator('#h-pal').count(), 1)
    assert.equal(await page.locator('#account-nav, .h-summary').count(), 0)
    assert.deepEqual(await page.locator('#nav .requires-session .l').allTextContents(),
      ['Mi semestre', 'Planificar', 'Asistente', 'Grupos de estudio', 'Recursos', 'Buzón de sugerencias'])
    assert.equal(await page.locator('#nav .requires-session .nav-lock').count(), 6)

    const menu = await profile(page, 'Iniciar sesión')
    await menu.getByRole('radio', { name: 'Oscuro' }).click()
    await page.keyboard.press('Escape')
    if (mobile) await page.locator('#trig').click()
    await page.locator('#nav [data-n="Planificar"]').click()
    const prompt = page.locator('#sign-in-prompt')
    await prompt.getByText('Inicia sesión para usar el Planificador.').waitFor()
    assert.match(await prompt.getByRole('link').getAttribute('href'), /\/login\?returnTo=planificar$/)
    assert.equal(new URL(page.url()).pathname, '/inicio')
    await page.keyboard.press('Escape')
    await prompt.waitFor({ state: 'hidden' })

    await page.getByRole('button', { name: 'Explorar la malla' }).click()
    await page.getByRole('region', { name: /Grafo de cursos/ }).waitFor()
    assert.equal(await page.getByRole('button', { name: 'Mi avance', exact: true }).count(), 0)
    await page.getByLabel('Carrera', { exact: true }).selectOption('ambiental')
    await page.locator('.oc-header').getByRole('heading', { name: /Ambiental/ }).waitFor()
    await page.getByLabel('Qué explorar').selectOption('req')
    await page.locator('[data-course]').first().click()
    await page.locator('.oc-status strong').waitFor()
    await page.getByRole('button', { name: 'Ficha del curso', exact: true }).click()
    await page.getByLabel('Curso de la ficha', { exact: true }).selectOption({ index: 1 })
    await page.locator('.oc-course-sheet').getByRole('heading', { name: '¿Qué requiere?' }).waitFor()
    assert.equal(await page.locator('.oc-grade').count(), 0)
    assert.deepEqual(reads, [])
    await page.getByRole('button', { name: 'Explorar', exact: true }).click()
    await page.getByRole('button', { name: /¿Qué puedo llevar\?/ }).click()
    await prompt.getByRole('link', { name: 'Iniciar sesión' }).click()
    await page.waitForURL('**/login?returnTo=malla-disponibilidad')
    await signIn(page)
    await page.waitForURL('**/mi-carrera?explorar=disponibles')
    await page.locator('.oc[data-mode="noreq"]').waitFor()
    assert.equal(await page.getByLabel('Qué explorar').inputValue(), 'noreq')
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
    assert.equal(await page.locator('#nav .requires-session').count(), 0)
    assert.equal(await page.locator('[data-account="admin"]').count(), 0)
    if (mobile) await page.setViewportSize({ width: 320, height: 400 })
    const signedInMenu = await profile(page, 'Cerrar sesión')
    assert.equal(await page.locator('#nav [data-account]').count(), 0)
    assert.deepEqual(await signedInMenu.locator('[data-account]').evaluateAll(items => items.map(item => item.dataset.account)), ['profile', 'preferences', 'personal-ai', 'export', 'arcade'])
    assert.equal(await signedInMenu.locator('[data-account="arcade"]').getAttribute('aria-disabled'), mobile ? 'true' : null)
    assert(await signedInMenu.evaluate(el => el.scrollWidth <= el.clientWidth))
    assert.equal(await signedInMenu.evaluate(el => getComputedStyle(el).scrollbarWidth), 'none')
    if (mobile) assert(await signedInMenu.evaluate(el => {
      el.scrollTop = el.scrollHeight
      const scrollable = el.scrollTop > 0
      el.scrollTop = 0
      return scrollable
    }))
    await signedInMenu.getByRole('menuitem', { name: 'Mi perfil', exact: true }).click()
    await page.waitForURL('**/mi-perfil')
    await page.locator('#profile-preferences h2').first().waitFor()
    if (mobile) await page.setViewportSize({ width, height: 900 })
    await page.goBack()
    await page.waitForURL(url => url.pathname === '/mi-carrera')

    await (await profile(page, 'Cerrar sesión')).getByRole('menuitem', { name: 'Cerrar sesión' }).click()
    await prompt.getByRole('heading', { name: 'Sesión cerrada' }).waitFor()
    await prompt.getByRole('link', { name: 'Iniciar sesión' }).waitFor()
    await prompt.getByRole('button', { name: 'Continuar como invitado' }).click()
    await prompt.waitFor({ state: 'hidden' })
    await page.getByText('Modo invitado', { exact: false }).waitFor()
    assert.equal(new URL(page.url()).pathname, '/mi-carrera')
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
    const guestMenu = await profile(page, 'Iniciar sesión')
    assert.equal(await guestMenu.locator('[data-account]').count(), 0)
    await page.goto(base + '/mi-perfil')
    await page.locator('.restricted-page a[href*="returnTo=mi-perfil"]').waitFor()
    assert.equal(await page.locator('#profile-preferences').count(), 0)
    await page.goto(base + '/buzon-docente')
    await page.locator('.restricted-page').getByText(/Buzón de sugerencias · Docente/).waitFor()
    assert.equal(await page.locator('#official-mailbox').count(), 0)
    await page.locator('.restricted-page a').click()
    await signIn(page)
    await page.waitForURL('**/buzon-docente')
    await page.locator('#official-mailbox').waitFor()
    await (await profile(page, 'Cerrar sesión')).getByRole('menuitem', { name: 'Cerrar sesión' }).click()
    await prompt.getByRole('heading', { name: 'Sesión cerrada' }).waitFor()
    await prompt.getByRole('link', { name: 'Iniciar sesión' }).waitFor()
    await prompt.getByRole('button', { name: 'Continuar como invitado' }).click()
    await prompt.waitFor({ state: 'hidden' })
    await page.waitForURL('**/inicio')
    await page.getByRole('button', { name: 'Explorar la malla' }).waitFor()
    await page.close()
  }

  const page = await browser.newPage()
  await mockPortalSession(page)
  await page.goto(base + '/login?returnTo=https%3A%2F%2Fexample.invalid')
  await signIn(page)
  await page.waitForURL(base + '/inicio')
  await page.close()
  assert.deepEqual(errors, [])
  console.log('PASS: public entry, curriculum, guest locks, direct links, login return, theme, logout and redirect validation on desktop and mobile.')
} finally { await browser.close() }
