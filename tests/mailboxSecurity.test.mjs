import test from 'node:test'
import assert from 'node:assert/strict'
import { createMailboxHandler } from '../api/mailbox.js'
import { MAILBOX_TYPES } from '../src/shared/data/mailboxTypes.js'

const env = { MAILBOX_WEBHOOK_URL: 'https://script.google.com/macros/s/fixture/exec',
  VITE_SUPABASE_URL: 'https://fixture.supabase.co', VITE_SUPABASE_ANON_KEY: 'fixture' }
const body = { categoria: 'Aplicativo', tipo: MAILBOX_TYPES.Aplicativo.tipos[0][0], carrera: 'ia',
  mensaje: 'Una sugerencia de prueba para mejorar la navegación.', detalles: {} }
async function send({ method = 'POST', token = 'fixture-token', valid = true, quota = true, quotaError = null, institution = 'esan', payload = body } = {}) {
  const calls = []
  const handler = createMailboxHandler({ createClient: () => ({
    auth: { getUser: async () => ({ data: { user: valid ? { id: 'fixture' } : null }, error: null }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({data:{institution_id:institution,carrera:'ia'},error:null}) }) }) }),
    rpc: async name => { calls.push(name); return { data: quota, error: quotaError } }
  }), fetch: async (_url, options) => { calls.push(JSON.parse(options.body)); return { ok: true, text: async () => 'OK' } } })
  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const request = new Request('https://lyra.example.invalid/api/mailbox', {
    method, headers, body: method === 'POST' ? JSON.stringify(payload) : undefined
  })
  const res = await handler(request, env)
  return { res, calls }
}
test('mailbox blocks unauthenticated, invalid-session and rate-limited messages before delivery', async () => {
  for (const options of [{ token: '' }, { valid: false }]) {
    const { res, calls } = await send(options)
    assert.equal(res.status, 401); assert.equal(calls.length, 0)
  }
  const limited = await send({ quota: false })
  assert.equal(limited.res.status, 429); assert.deepEqual(limited.calls, ['mailbox_take_quota'])
  assert.equal(limited.res.headers.get('Retry-After'), '60')
  assert.equal((await send({ quotaError: {} })).res.status, 503)
  assert.equal((await send({ payload: { ...body, mensaje: 'corto' } })).res.status, 400)
  const method = await send({ method: 'GET' })
  assert.equal(method.res.status, 405)
  assert.equal(method.res.headers.get('Allow'), 'POST')
  assert.equal(method.res.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await method.res.json(), { ok: false })
  assert.deepEqual(method.calls, [])
})
test('mailbox accepts an authorized message without forwarding identity or tokens', async () => {
  const { res, calls } = await send()
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { ok: true })
  assert.equal(calls[1].alias, 'Anónimo')
  assert.ok(!JSON.stringify(calls[1]).includes('fixture-token'))
})

test('other universities cannot forge institutional mailbox categories or careers',async()=>{
 const category=Object.keys(MAILBOX_TYPES).find(k=>k!=='Aplicativo')
 const denied=await send({institution:'external',payload:{...body,categoria:category,tipo:MAILBOX_TYPES[category].tipos[0][0]}})
 assert.equal(denied.res.status,403);assert.deepEqual(denied.calls,[])
 const accepted=await send({institution:'external',payload:{...body,carrera:'forged'}})
 assert.equal(accepted.res.status,200);assert.equal(accepted.calls[1].carrera,'ia')
})
