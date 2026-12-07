const now = Date.now()
const user = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'visitor@example.invalid',
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: { provider: 'email' },
  user_metadata: {},
  created_at: new Date(now).toISOString(),
}
const authKey = 'sb-setup-fixture-auth-token'
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
const expires = Math.floor(now / 1000) + 3600
const session = {
  access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, session_id: 'portal-fixture', exp: expires, role: 'authenticated' })}.fixture`,
  refresh_token: 'fixture', expires_at: expires, expires_in: 3600, token_type: 'bearer', user,
}

export async function mockPortalSession(page, { signedIn = false } = {}) {
  if (signedIn) {
    await page.addInitScript(({ authKey, session }) => {
      if (localStorage.getItem('portal-fixture-seeded')) return
      localStorage.setItem('portal-fixture-seeded', '1')
      localStorage.setItem(authKey, JSON.stringify(session))
      localStorage.setItem(`${authKey}:web-activity:v1:portal-fixture`, JSON.stringify({ at: Date.now() }))
    }, { authKey, session })
  }
  const reads = []
  await page.route('https://setup-fixture.supabase.co/**', async route => {
    const path = new URL(route.request().url()).pathname
    let data = []
    if (path === '/auth/v1/user') data = user
    else if (path === '/auth/v1/logout') return route.fulfill({ status: 204 })
    else if (path.endsWith('/functions/v1/auth-by-code')) data = { ok: true, session }
    else if (path.endsWith('/profiles')) data = [{ id: user.id, carrera: 'ia', alias: 'Visitante de prueba' }]
    else if (path.endsWith('/progress')) data = [{ done: ['calc1'], plan: [] }]
    else if (path.endsWith('/student_setup')) data = [{ completed_at: user.created_at, preferences: {}, draft: {} }]
    else if (path.endsWith('/rpc/moderation_access')) data = { admin: false, scopes: [] }
    if (path.startsWith('/rest/')) reads.push(path)
    await route.fulfill({ json: data })
  })
  return { reads }
}
