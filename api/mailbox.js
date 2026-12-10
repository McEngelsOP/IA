import { vercelHandler } from '../src/server/vercel.js'
import { MAILBOX_TYPES } from '../src/shared/data/mailboxTypes.js'
import { createClient as makeClient } from '@supabase/supabase-js'

const safeCell = text => /^[=+@-]/.test(text) ? "'" + text : text
function json(status, body, headers) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

export function createMailboxHandler({ createClient = makeClient, fetch = globalThis.fetch } = {}) {
  return async function handler(request, env) {
    if (request.method !== 'POST') return json(405, { ok: false }, { Allow: 'POST' })
    const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get('authorization') || '')?.[1]
    if (!token) return json(401, { ok: false })
    try {
      const endpoint = env.MAILBOX_WEBHOOK_URL
      const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL
      const key = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY
      if (!endpoint || !url || !key) return json(503, { ok: false })
      const destination = new URL(endpoint)
      if (destination.protocol !== 'https:' || destination.hostname !== 'script.google.com' ||
        !/^\/macros\/s\/[^/]+\/exec$/.test(destination.pathname)) return json(503, { ok: false })
      const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` } } })
      const { data: identity, error: authError } = await client.auth.getUser(token)
      if (authError || !identity?.user) return json(401, { ok: false })
      const profile=await client.from('profiles').select('institution_id,carrera').eq('id',identity.user.id).maybeSingle();
      if(profile.error||!profile.data)return json(503, {ok:false});
      const data = request.body ? await request.json() : undefined
      if(profile.data.institution_id!=='esan'&&data?.categoria!=='Aplicativo')return json(403, {ok:false});
      const config = MAILBOX_TYPES[data?.categoria]
      if (!config || !config.tipos.some(([name]) => name === data.tipo) ||
        typeof data.mensaje !== 'string' || data.mensaje.trim().length < 25 || data.mensaje.length > 800 ||
        typeof data.carrera !== 'string' || !/^[a-z0-9_-]{1,40}$/i.test(data.carrera)) return json(400, { ok: false })
      const details = data.detalles || {}
      const allowed = new Set(config.f.map(f => f[1]))
      if (typeof details !== 'object' || Array.isArray(details) || Object.entries(details).some(([k,v]) =>
        !allowed.has(k) || typeof v !== 'string' || v.length > 160)) return json(400, { ok: false })
      if (data.gravedad && !['Leve','Moderado','Grave'].includes(data.gravedad)) return json(400, { ok: false })
      const { data: allowedToSend, error: quotaError } = await client.rpc('mailbox_take_quota')
      if (quotaError) return json(503, { ok: false })
      if (allowedToSend !== true) return json(429, { ok: false }, { 'Retry-After': '60' })
      const message = [data.mensaje.trim(), ...Object.entries(details).map(([k,v]) => k + ': ' + v),
        ...(data.gravedad ? ['Gravedad: ' + data.gravedad] : [])].join('\n\n')
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ fecha_legible: new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' }),
          carrera: profile.data.carrera||'Sin carrera asignada', alias: 'Anónimo', categoria: data.categoria,
          categoria_nombre: data.categoria + ' · ' + data.tipo, mensaje: safeCell(message) }),
        signal: AbortSignal.timeout(25000), redirect: 'follow'
      })
      if (!response.ok || (await response.text()).trim() !== 'OK') {
        console.error('Mailbox upstream did not confirm reception')
        return json(502, { ok: false })
      }
      return json(200, { ok: true })
    } catch {
      console.error('Mailbox request failed')
      return json(502, { ok: false })
    }
  }
}

export const handleMailbox = createMailboxHandler()
export default vercelHandler(handleMailbox)
