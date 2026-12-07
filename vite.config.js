import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { PORTAL_PATHS } from './src/app/navigation.js'

function lyraRoutes() {
  const pages = new Map(PORTAL_PATHS.map(path => [path, '/pagina.html']))
  pages.set('/login', '/login.html')

  function install(server) {
    server.middlewares.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next()
      const url = new URL(req.url, 'http://localhost')
      const path = url.pathname.replace(/\/$/, '')
      if (url.pathname === '/' || (path !== url.pathname && pages.has(path))) {
        res.writeHead(307, { Location: (path || '/inicio') + url.search })
        return res.end()
      }
      if (pages.has(path)) req.url = pages.get(path) + url.search
      next()
    })
  }

  return { name: 'lyra-routes', configureServer: install, configurePreviewServer: install }
}

export default defineConfig({
  base: './',
  plugins: [react(), lyraRoutes()],
  optimizeDeps: {
    entries: ['pagina.html', 'login.html', 'ios-android.html']
  },
  build: {
    manifest: true,
    rollupOptions: {
      input: {
        pagina: 'pagina.html',
        offline: 'offline.html',
        login: 'login.html',
        mobile: 'ios-android.html',
        promocional: 'Pagina promocional/index.html'
      }
    }
  },
  server: {
    port: 5173,
    open: '/inicio'
  }
})

