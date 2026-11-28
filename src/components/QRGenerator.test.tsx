import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import QRGenerator from './QRGenerator'

const formatLabels = ['URL', 'Texto', 'Wi-Fi', 'Contacto (vCard)', 'Correo', 'Teléfono']

describe('QRGenerator field help', () => {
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

  async function selectFormat(label: string) {
    const trigger = document.querySelector('[role="combobox"]') as HTMLElement
    await act(async () => { trigger.click() })
    const option = Array.from(document.querySelectorAll('[role="option"]'))
      .find((element) => element.textContent?.includes(label))
    await act(async () => { option?.click() })
  }

  function helpFor(control: Element | null): string {
    const ids = control?.getAttribute('aria-describedby')?.split(' ') ?? []
    return ids
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
  }

  it('muestra la ayuda del formato y del campo URL al abrir la página', async () => {
    await act(async () => { root.render(<QRGenerator />) })

    const urlInput = container.querySelector('input[type="url"]')
    expect(helpFor(urlInput)).toContain('https://')
    expect(container.textContent).toContain('Elegí qué tipo de dato vas a guardar en el código QR.')
  })

  it('muestra ayuda para los campos de cada formato', async () => {
    await act(async () => { root.render(<QRGenerator />) })

    for (const label of formatLabels.slice(1)) {
      await selectFormat(label)

      const controls = Array.from(container.querySelectorAll('input, textarea, button[role="combobox"]'))
      expect(controls.length).toBeGreaterThan(1)
      expect(controls.every((control) => helpFor(control).trim().length > 0)).toBe(true)
    }
  })
})
