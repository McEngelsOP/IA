import { handleCommunications } from '../api/communications.js'
import { handleMailbox } from '../api/mailbox.js'
import { PORTAL_PATHS } from './app/navigation.js'

const pages = new Map(PORTAL_PATHS.map(path => [path, '/pagina.html']))
pages.set('/login', '/login.html')
pages.set('/promocional', '/Pagina%20promocional/index.html')

export default {
  fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/') {
      return new Response(null, { status: 307, headers: { Location: '/inicio' + url.search } })
    }
    if (url.pathname.endsWith('/')) {
      url.pathname = url.pathname.replace(/\/+$/, '') || '/'
      const location = url.pathname.startsWith('//') ? url.href : url.pathname + url.search
      return new Response(null, { status: 308, headers: { Location: location } })
    }

    if (url.pathname === '/api/mailbox') return handleMailbox(request, env)
    if (url.pathname === '/api/communications') return handleCommunications(request, env)

    const page = pages.get(url.pathname)
    if (!page) return env.ASSETS.fetch(request)
    url.pathname = page
    return env.ASSETS.fetch(new Request(url, request))
  }
}
