// The Android package and the manual GitHub Pages build serve the HTML files directly.
export const cleanPaths = import.meta.env.MODE !== 'android' && import.meta.env.VITE_LEGACY_ROUTES !== 'true'

export const loginPath = cleanPaths ? './login' : './login.html'
export const homePath = cleanPaths ? './inicio' : './pagina.html'
export const promotionalPath = './Pagina%20promocional/index.html'
