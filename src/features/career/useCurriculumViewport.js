import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

const defaultViewport = { zoom: 1, left: 0, top: 0 }
const boundedZoom = zoom => Math.min(1.8, Math.max(0.6, Math.round(zoom * 100) / 100))

function readViewport(key) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key))
    if (saved && [saved.zoom, saved.left, saved.top].every(Number.isFinite)) {
      return { zoom: boundedZoom(saved.zoom), left: Math.max(0, saved.left), top: Math.max(0, saved.top) }
    }
  } catch { /* Keep working in memory if browser storage is unavailable. */ }
  return { ...defaultViewport }
}

export function useCurriculumViewport({ owner, catalog, revision, visible }) {
  const key = 'lyra:curriculum-viewport:' + JSON.stringify([owner ?? null, catalog, revision])
  const [initial] = useState(() => readViewport(key))
  const [zoom, setZoom] = useState(initial.zoom)
  const viewport = useRef(initial)
  const scroller = useRef(null)
  const saveTimer = useRef(null)
  const dirty = useRef(false)

  const save = useCallback(() => {
    if (!dirty.current) return
    try { sessionStorage.setItem(key, JSON.stringify(viewport.current)) } catch { /* Storage is optional. */ }
    dirty.current = false
  }, [key])

  useEffect(() => {
    window.addEventListener('pagehide', save)
    return () => {
      window.removeEventListener('pagehide', save)
      clearTimeout(saveTimer.current)
      save()
    }
  }, [save])

  useLayoutEffect(() => {
    if (!visible || !scroller.current) return
    const { left, top } = viewport.current
    scroller.current.scrollTo({ left, top, behavior: 'instant' })
  }, [visible, zoom])

  function rememberScroll({ currentTarget }) {
    viewport.current.left = currentTarget.scrollLeft
    viewport.current.top = currentTarget.scrollTop
    dirty.current = true
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(save, 150)
  }

  function adjustZoom(next) {
    const node = scroller.current
    const target = boundedZoom(next)
    if (!node || target === zoom) return
    const centerX = node.clientWidth / 2
    const centerY = node.clientHeight / 2
    viewport.current = {
      zoom: target,
      left: Math.max(0, (node.scrollLeft + centerX) * target / zoom - centerX),
      top: Math.max(0, (node.scrollTop + centerY) * target / zoom - centerY),
    }
    dirty.current = true
    setZoom(target)
  }

  const reveal = useCallback(course => {
    const scale = viewport.current.zoom
    scroller.current?.scrollTo({
      left: Math.max(0, course.x * scale - 80),
      top: Math.max(0, course.y * scale - 100),
      behavior: 'instant',
    })
  }, [])

  return { scroller, zoom, adjustZoom, rememberScroll, reveal }
}
