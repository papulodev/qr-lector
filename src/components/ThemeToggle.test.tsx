import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ThemeToggle from './ThemeToggle'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('ThemeToggle', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  async function render(resolvedMode: 'light' | 'dark', onToggle: () => void) {
    await act(async () => {
      root.render(<ThemeToggle resolvedMode={resolvedMode} onToggle={onToggle} />)
    })
  }

  it('names the opposite scheme as the next action', async () => {
    await render('light', () => {})

    expect(container.querySelector('button')?.textContent).toContain('Activar modo oscuro')
  })

  it('offers to return to light when dark is active', async () => {
    await render('dark', () => {})

    expect(container.querySelector('button')?.textContent).toContain('Activar modo claro')
  })

  it('calls onToggle when pressed', async () => {
    const onToggle = vi.fn()
    await render('dark', onToggle)

    const button = container.querySelector('button')
    act(() => { button?.click() })

    expect(onToggle).toHaveBeenCalledOnce()
  })
})
