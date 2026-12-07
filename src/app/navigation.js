export const NAV = [
  { n: 'Inicio', i: 'home' },
  { n: 'Mi carrera', i: 'cap' },
  { n: 'Mi semestre', i: 'cal' },
  { n: 'Planificar', i: 'compass' },
  { n: 'Asistente', i: 'sparkles' },
  { n: 'Grupos de estudio', i: 'users', secondary: true },
  { n: 'Mod Focus', i: 'target', secondary: true },
  { n: 'Recursos', i: 'library', secondary: true },
  { n: 'Buzón de sugerencias', i: 'inbox', secondary: true, kids: [['Aplicativo', 'phone'], ['Docente', 'teach'], ['Universidad', 'landmark']] }
]
export const GUEST_AVAILABILITY_TARGET = 'malla-disponibilidad'
const PUBLIC_PAGES = new Set(['Inicio', 'Mi carrera', 'Mod Focus'])

export function isPublicPage(page) {
  return PUBLIC_PAGES.has(page)
}

export const TABS = [['Carrera', 'cap', 'Mi carrera'], ['Inicio', 'home', 'Inicio'], ['Semestre', 'cal', 'Mi semestre']]
const ALIASES = { 'Malla Curricular': 'Mi carrera', 'Calendario/Horarios': 'Mi semestre', 'Asesor IA': 'Asistente', 'Brújula IA': 'Planificar', 'What-if': 'Planificar', 'Proyección': 'Planificar' }
const ROUTES = [
  ['inicio', 'Inicio'],
  ['mi-carrera', 'Mi carrera'],
  ['mi-semestre', 'Mi semestre'],
  ['planificar', 'Planificar'],
  ['asistente', 'Asistente'],
  ['grupos-de-estudio', 'Grupos de estudio'],
  ['mod-focus', 'Mod Focus'],
  ['recursos', 'Recursos'],
  ['buzon', 'Buzón de sugerencias'],
  ['buzon-aplicativo', 'Buzón de sugerencias', 'Aplicativo'],
  ['buzon-docente', 'Buzón de sugerencias', 'Docente'],
  ['buzon-universidad', 'Buzón de sugerencias', 'Universidad'],
  ['mi-perfil', 'Mi perfil'],
  ['mi-ia', 'Mi IA'],
  ['preferencias', 'Preferencias'],
  ['administracion', 'Administración']
]

export const PORTAL_PATHS = ROUTES.map(([path]) => `/${path}`)

export function portalPath({ page, kid }) {
  return ROUTES.find(([, name, section = null]) => name === page && section === kid)?.[0]
}

export function signInDestination(target, { base, cleanPaths, homePath }) {
  const url = new URL(homePath, base)
  const slug = target === GUEST_AVAILABILITY_TARGET ? 'mi-carrera' : target
  const route = ROUTES.find(([path]) => path === slug)
  if (!route) return url

  const [path, page, kid] = route
  if (cleanPaths) url.pathname = new URL('./' + path, url).pathname
  else url.hash = new URLSearchParams({ view: page, ...(kid ? { section: kid } : {}) }).toString()
  if (target === GUEST_AVAILABILITY_TARGET) url.searchParams.set('explorar', 'disponibles')
  return url
}

export function readPortalRoute(url) {
  const slug = url.pathname.split('/').filter(Boolean).at(-1)
  const match = ROUTES.find(([path]) => path === slug)
  if (match) return { page: match[1], kid: match[2] ?? null }

  const params = new URLSearchParams(url.hash.slice(1))
  const name = params.get('view'), section = params.get('section')
  if (!name) return null
  const route = resolveRoute(section || name, section ? name : undefined)
  return portalPath(route) ? route : null
}

export function resolveRoute(name, parent) {
  if (parent === 'Herramientas') return { page: ALIASES[name] || name, kid: null }
  if (name === 'Herramientas' && !parent) return { page: 'Planificar', kid: null }
  return { page: ALIASES[parent || name] || parent || name, kid: parent ? name : null }
}
export function validRoute(snapshot) {
  if (!snapshot || typeof snapshot.page !== 'string') return false
  const route = resolveRoute(snapshot.kid || snapshot.page, snapshot.kid ? snapshot.page : undefined)
  return Boolean(portalPath(route))
}
