import { portalPath, readPortalRoute } from '../../app/navigation.js'
import { cleanPaths, loginPath } from './appPaths.js'

const KEY = 'esan-navigation-v1'
const isDemo = import.meta.env.DEV && import.meta.env.MODE === 'lyra-demo'
export function createWebNavigation({ win = window, scroller, initial, valid, restore, ready = () => true }) {
  const history = win.history
  history.scrollRestoration = 'manual'
  let applying = false, frame = 0, pendingScroll = null
  const state = () => history.state?.[KEY]
  const write = (snapshot, replace) => {
    let url = new URL(win.location.href)
    if (cleanPaths) {
      const path = portalPath(snapshot)
      if (!path) return
      const search = url.search
      url = new URL('./' + path, url)
      url.search = search
    } else {
      url.hash = 'view=' + encodeURIComponent(snapshot.page) + (snapshot.kid ? '&section=' + encodeURIComponent(snapshot.kid) : '')
    }
    history[replace ? 'replaceState' : 'pushState']({ ...history.state, [KEY]: snapshot }, '', url)
  }
  const capture = () => {
    if (applying || pendingScroll !== null) return
    const current = state()
    if (current) history.replaceState({ ...history.state, [KEY]: { ...current, scroll: scroller.scrollTop } }, '')
  }
  function apply(snapshot) {
    applying = true
    restore(snapshot)
    pendingScroll = snapshot.scroll || 0
    refresh()
  }
  function refresh() {
    win.requestAnimationFrame(() => {
      if (pendingScroll !== null && ready()) { scroller.scrollTop = pendingScroll; pendingScroll = null }
      applying = false
    })
  }
  const route = readPortalRoute(new URL(win.location.href))
  const previous = state(), hasSavedEntry = valid(previous)
  const saved = hasSavedEntry && (!route || (previous.page === route.page && previous.kid === route.kid))
  const entry = saved ? previous : { ...initial, ...route }
  // Direct demo links open without an authentication entry in browser history.
  if (!hasSavedEntry && !isDemo) {
    const referrer = win.document.referrer
    const login = new URL(loginPath, win.location.href)
    const legacyLogin = new URL('./login.html', win.location.href)
    const from = referrer && new URL(referrer)
    const cameFromLogin = from && from.origin === login.origin && [login.pathname, legacyLogin.pathname].includes(from.pathname)
    const appUrl = win.location.href
    if (!cameFromLogin) {
      history.replaceState({ esanLoginEntry: true }, '', login)
      history.pushState({ [KEY]: entry }, '', appUrl)
    }
  }
  write(entry, true)
  apply(entry)
  const onScroll = () => {
    if (frame || applying) return
    frame = win.requestAnimationFrame(() => { frame = 0; capture() })
  }
  const onPop = event => {
    const snapshot = event.state?.[KEY]
    if (snapshot && valid(snapshot)) apply(snapshot)
    else if (event.state?.esanLoginEntry) win.location.replace(new URL(loginPath, win.location.href).href)
  }
  scroller.addEventListener('scroll', onScroll, { passive: true })
  win.addEventListener('popstate', onPop)
  win.addEventListener('pagehide', capture)
  return {
    capture, refresh,
    push(snapshot) { capture(); pendingScroll = null; applying = false; write(snapshot, false) },
    current: state,
    dispose() {
      win.cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', onScroll)
      win.removeEventListener('popstate', onPop)
      win.removeEventListener('pagehide', capture)
    },
  }
}
