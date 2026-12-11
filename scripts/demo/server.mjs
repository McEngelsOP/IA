import { randomBytes } from 'node:crypto'
import { basename } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { createServer } from 'vite'
import { PORTAL_PATHS } from '../../src/app/navigation.js'

export const demoOrigin = 'http://lyra-demo.localhost:5174'
const { host, port } = new URL(demoOrigin)
const root = fileURLToPath(new URL('../../', import.meta.url))
const routes = new Set(PORTAL_PATHS)
const loginPaths = new Set(['/', '/login', '/login/', '/login.html', '/login.html/'])

export async function startDemo({ guest = false, open = false } = {}) {
  const nonce = randomBytes(24).toString('base64')
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}'`, "style-src 'self' 'unsafe-inline'",
    "connect-src 'self'", "img-src 'self' data: blob:", "font-src 'self' data:",
    "worker-src 'none'", "frame-src 'none'", "frame-ancestors 'none'", "object-src 'none'",
    "base-uri 'none'", "form-action 'none'",
  ].join('; ')

  const demo = {
    name: 'lyra-local-review',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.headers.host !== host) return res.writeHead(403).end()
        if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
        const url = new URL(req.url, demoOrigin)
        const path = url.pathname.replace(/\/$/, '')
        if (loginPaths.has(url.pathname) || (path !== url.pathname && routes.has(path))) {
          return res.writeHead(307, { Location: (loginPaths.has(url.pathname) ? '/inicio' : path) + url.search }).end()
        }
        if (routes.has(path)) req.url = '/pagina.html' + url.search
        next()
      })
    },
    transformIndexHtml(html, context) {
      if (basename(context.filename) !== 'pagina.html') return
      const label = '<span id="lyra-demo-label" title="Datos ficticios. Guardado deshabilitado.">Modo demo</span>'
      return {
        html: html.replace('<div class="pf">', `${label}\n  <div class="pf">`),
        tags: [{ tag: 'link', attrs: { rel: 'stylesheet', href: '/scripts/demo/label.css' }, injectTo: 'head' }],
      }
    },
  }

  process.env.NODE_ENV = 'development'
  const server = await createServer({
    root, configFile: false, envFile: false, envPrefix: [], mode: 'lyra-demo',
    html: { cspNonce: nonce }, plugins: [demo, react()],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(demoOrigin),
      __LYRA_DEMO_GUEST__: JSON.stringify(guest),
    },
    resolve: { alias: [{
      find: /^\.{1,2}\/(?:.*\/)?getSupabaseClient\.js$/,
      replacement: fileURLToPath(new URL('./client.js', import.meta.url)).replaceAll('\\', '/'),
    }] },
    optimizeDeps: { entries: ['pagina.html'], include: ['@supabase/supabase-js'] },
    cacheDir: 'node_modules/.vite-lyra-demo',
    server: {
      host: '127.0.0.1', port: Number(port), strictPort: true, open: open ? `${demoOrigin}/inicio` : false,
      cors: false,
      headers: { 'Content-Security-Policy': csp, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
    },
  })
  try {
    await server.listen()
    return server
  } catch (error) {
    await server.close()
    throw error
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await startDemo({ guest: process.argv.includes('--guest'), open: !process.argv.includes('--no-open') })
  console.log(`Modo demo · ${demoOrigin}/inicio`)
}
