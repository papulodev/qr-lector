import { useCallback, useEffect, useRef, useState } from 'react'
import type { ThemeMode } from '@astryxdesign/core/theme'

export const COLOR_MODE_STORAGE_KEY = 'color-scheme'

const DARK_QUERY = '(prefers-color-scheme: dark)'
const TRANSITION_MS = 180

export type ColorMode = ThemeMode
export type ResolvedColorMode = Exclude<ColorMode, 'system'>

function getStoredMode(): ColorMode {
  try {
    const value = localStorage.getItem(COLOR_MODE_STORAGE_KEY)
    if (value === 'light' || value === 'dark') return value
  } catch {
    // Storage can be blocked; the in-memory preference still works.
  }
  return 'system'
}

function getSystemDark(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia(DARK_QUERY).matches
}

export function useColorMode() {
  const [mode, setModeState] = useState<ColorMode>(getStoredMode)
  const [systemDark, setSystemDark] = useState(getSystemDark)
  const transitionTimer = useRef<number | null>(null)

  const startTransition = useCallback(() => {
    if (typeof document === 'undefined') return
    document.documentElement.classList.add('theme-transition')
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current)
    transitionTimer.current = window.setTimeout(() => {
      document.documentElement.classList.remove('theme-transition')
      transitionTimer.current = null
    }, TRANSITION_MS)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(DARK_QUERY)
    const onChange = (event: MediaQueryListEvent) => {
      startTransition()
      setSystemDark(event.matches)
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [startTransition])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== COLOR_MODE_STORAGE_KEY && event.key !== null) return
      startTransition()
      setModeState(getStoredMode())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [startTransition])

  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
    if (meta) meta.content = mode === 'system' ? 'light dark' : mode
  }, [mode])

  useEffect(() => () => {
    if (transitionTimer.current !== null) window.clearTimeout(transitionTimer.current)
    document.documentElement.classList.remove('theme-transition')
  }, [])

  const resolvedMode: ResolvedColorMode = mode === 'system'
    ? (systemDark ? 'dark' : 'light')
    : mode

  const setMode = useCallback((next: ColorMode) => {
    startTransition()
    setModeState(next)
    try {
      if (next === 'system') localStorage.removeItem(COLOR_MODE_STORAGE_KEY)
      else localStorage.setItem(COLOR_MODE_STORAGE_KEY, next)
    } catch {
      // Storage can be blocked; keep the preference for this session only.
    }
  }, [startTransition])

  const toggle = useCallback(() => {
    const target: ResolvedColorMode = resolvedMode === 'dark' ? 'light' : 'dark'
    const system: ResolvedColorMode = systemDark ? 'dark' : 'light'
    setMode(target === system ? 'system' : target)
  }, [resolvedMode, setMode, systemDark])

  return { mode, resolvedMode, setMode, toggle } as const
}
