import { createClient } from '@supabase/supabase-js'
import { workspaceAnswer, workspaceRows, workspaceUser } from '../../tests/helpers/workspaceFixture.mjs'

let client

export function getSupabaseClient() {
  if (!import.meta.env.DEV || import.meta.env.MODE !== 'lyra-demo' || __LYRA_DEMO_GUEST__) return null
  if (location.origin !== import.meta.env.VITE_SUPABASE_URL) throw new Error('Origen de demo inválido')
  if (client) return client

  const now = Date.now()
  const rows = workspaceRows('ia', now)
  rows.profiles[0].alias = 'Estudiante demo'
  rows.student_preferences = [{ values: {} }]
  const readOnlyRpc = {
    moderation_access: { admin: false, scopes: [] },
    focus_active_session: null,
    focus_daily_summary: { seconds: 0, completed_count: 0, interrupted_count: 0, sessions: [] },
    get_course_difficulty_stats: { total_votes: 0, avg_rating: null },
  }
  async function fixtureFetch(input, options) {
    const { pathname } = new URL(input)
    const method = options?.method ?? 'GET'
    const resource = pathname.split('/').at(-1)
    if (pathname.startsWith('/rest/v1/rpc/') && method === 'POST' && Object.hasOwn(readOnlyRpc, resource)) {
      return Response.json(readOnlyRpc[resource])
    }
    if (pathname === '/functions/v1/study-advisor' && method === 'POST') {
      return Response.json({ answer: workspaceAnswer, usage: { canSend: true } })
    }
    if (pathname.startsWith('/rest/v1/') && method === 'GET') {
      const data = Object.hasOwn(rows, resource) ? rows[resource] : []
      const single = new Headers(options?.headers).get('accept')?.includes('application/vnd.pgrst.object')
      return Response.json(single ? data[0] ?? null : data)
    }
    return Response.json({ message: 'El guardado está deshabilitado en modo demo.' }, { status: 403 })
  }

  const dataClient = createClient(location.origin, 'local-demo-fixture', {
    accessToken: async () => null,
    global: { fetch: fixtureFetch },
  })
  let session = { user: workspaceUser }
  const callbacks = new Set()
  const activityKey = `sb-lyra-demo-auth-token:web-activity:v1:${workspaceUser.id}`
  localStorage.setItem(activityKey, JSON.stringify({ at: now }))
  client = {
    from: dataClient.from.bind(dataClient),
    rpc: dataClient.rpc.bind(dataClient),
    functions: dataClient.functions,
    storage: dataClient.storage,
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      getUser: async () => ({ data: { user: session?.user ?? null }, error: null }),
      onAuthStateChange(callback) {
        callbacks.add(callback)
        return { data: { subscription: { unsubscribe: () => callbacks.delete(callback) } } }
      },
      stopAutoRefresh() {},
      async signOut() {
        session = null
        localStorage.removeItem(activityKey)
        for (const callback of callbacks) callback('SIGNED_OUT', null)
        return { error: null }
      },
    },
  }
  return client
}
