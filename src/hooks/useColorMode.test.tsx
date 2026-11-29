import { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COLOR_MODE_STORAGE_KEY, useColorMode } from './useColorMode'
import type { ColorMode } from './useColorMode'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let systemDark = false
let changeListener: ((event: MediaQueryListEvent) => void) | null = null

function installMatchMedia() {
  systemDark = false
  changeListener = null
  const query = {
    get matches() { return systemDark },
    media: '(prefers-color-scheme: dark)',
    addEventListener: vi.fn((type: string, listener: EventListenerOrEventListenerObject) => {
      if (type === 'change') changeListener = listener as (event: MediaQueryListEvent) => void
    }),
    removeEventListener: vi.fn(),
  } as unknown as MediaQueryList
  Object.defineProperty(window, 'matchMedia', {
    value: vi.fn(() => query),
    configurable: true,
    writable: true,
  })
}

function changeSystemPreference(dark: boolean) {
  systemDark = dark
  act(() => { changeListener?.({ matches: dark } as MediaQueryListEvent) })
}

let controller: ReturnType<typeof useColorMode> | undefined

function Probe() {
  const value = useColorMode()
  useEffect(() => { controller = value }, [value])
  return null
}

describe('useColorMode', () => {
  let container: HTMLDivElement
  let root: Root
  let meta: HTMLMetaElement

  beforeEach(() => {
    installMatchMedia()
    controller = undefined
    meta = document.createElement('meta')
    meta.name = 'color-scheme'
    meta.content = 'light dark'
    document.head.appendChild(meta)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    meta.remove()
  })

  async function render() {
    await act(async () => { root.render(<Probe />) })
  }

  function read(field: 'mode' | 'resolved'): string {
    return field === 'mode' ? controller?.mode ?? '' : controller?.resolvedMode ?? ''
  }

  function click(action: 'toggle' | ColorMode) {
    act(() => {
      if (action === 'toggle') controller?.toggle()
      else controller?.setMode(action)
    })
  }

  it('follows the system preference without storing an override', async () => {
    systemDark = true
    await render()

    expect(read('mode')).toBe('system')
    expect(read('resolved')).toBe('dark')
    expect(localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBeNull()
    expect(meta.content).toBe('light dark')
  })

  it('follows system changes while in system mode', async () => {
    await render()
    expect(read('resolved')).toBe('light')

    changeSystemPreference(true)
    expect(read('resolved')).toBe('dark')
  })

  it('stores an explicit override and reflects it in the meta tag', async () => {
    await render()
    click('toggle')

    expect(read('mode')).toBe('dark')
    expect(read('resolved')).toBe('dark')
    expect(localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBe('dark')
    expect(meta.content).toBe('dark')
  })

  it('returns to system mode when toggling back to the current system preference', async () => {
    await render()
    click('toggle')
    expect(read('mode')).toBe('dark')

    click('toggle')
    expect(read('mode')).toBe('system')
    expect(read('resolved')).toBe('light')
    expect(localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBeNull()
    expect(meta.content).toBe('light dark')
  })

  it('keeps a pinned scheme when the system later matches it', async () => {
    await render()
    click('toggle')
    expect(read('mode')).toBe('dark')

    changeSystemPreference(true)
    expect(read('mode')).toBe('dark')
    expect(read('resolved')).toBe('dark')
  })

  it('syncs when another tab clears the stored preference', async () => {
    localStorage.setItem(COLOR_MODE_STORAGE_KEY, 'dark')
    await render()
    expect(read('mode')).toBe('dark')

    act(() => {
      localStorage.removeItem(COLOR_MODE_STORAGE_KEY)
      window.dispatchEvent(new StorageEvent('storage', {
        key: COLOR_MODE_STORAGE_KEY,
        newValue: null,
      }))
    })

    expect(read('mode')).toBe('system')
    expect(meta.content).toBe('light dark')
  })

  it('ignores invalid stored values', async () => {
    localStorage.setItem(COLOR_MODE_STORAGE_KEY, 'sepia' as ColorMode)
    await render()

    expect(read('mode')).toBe('system')
  })
})
