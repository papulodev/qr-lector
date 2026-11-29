import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LinkProvider } from '@astryxdesign/core/Link'
import { BrowserRouter, Link } from 'react-router-dom'
import ResultPanel from './ResultPanel'
import { parseQR } from '../utils/parseQR'
import type { QRResult } from '../types/qr'

function resultFor(data: string): QRResult {
  return {
    data,
    version: 1,
    location: {
      topLeftCorner: { x: 0, y: 0 },
      topRightCorner: { x: 1, y: 0 },
      bottomRightCorner: { x: 1, y: 1 },
      bottomLeftCorner: { x: 0, y: 1 },
    },
  }
}

describe('ResultPanel contextual actions', () => {
  let container: HTMLDivElement
  let root: Root
  let clickSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      void this
    })
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    clickSpy.mockRestore()
    Reflect.deleteProperty(navigator, 'share')
    Reflect.deleteProperty(navigator, 'canShare')
    Reflect.deleteProperty(navigator, 'clipboard')
  })

  async function render(data: string) {
    await act(async () => {
      root.render(
        <BrowserRouter>
          <LinkProvider component={Link}>
            <ResultPanel
              result={resultFor(data)}
              error=""
              parsed={parseQR(data)}
              copied=""
              onCopy={() => {}}
              onRequestOpen={() => {}}
            />
          </LinkProvider>
        </BrowserRouter>,
      )
    })
  }

  it('renders a direct anchor for a phone number', async () => {
    await render('tel:+5491112345678')

    const link = Array.from(container.querySelectorAll('a'))
      .find((anchor) => anchor.textContent?.includes('Llamar'))
    expect(link?.getAttribute('href')).toBe('tel:+5491112345678')
    expect(link?.target).toBe('')
  })

  it('renders the three map providers in new tabs for geo coordinates', async () => {
    await render('geo:-34.6037,-58.3816')

    const links = Array.from(container.querySelectorAll('a'))
      .filter((anchor) => /OpenStreetMap|Google Maps|Apple Maps/.test(anchor.textContent ?? ''))
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'https://www.openstreetmap.org/?mlat=-34.6037&mlon=-58.3816#map=15/-34.6037/-58.3816',
      'https://www.google.com/maps/search/?api=1&query=-34.6037%2C-58.3816',
      'https://maps.apple.com/?ll=-34.6037%2C-58.3816',
    ])
    expect(links.every((link) => link.target === '_blank' && link.rel.includes('noopener'))).toBe(true)
  })

  it('does not render quick actions for plain text', async () => {
    await render('texto suelto')

    expect(container.textContent).not.toContain('Acciones rápidas')
  })

  function shareButton() {
    return Array.from(container.querySelectorAll('button'))
      .find((element) => element.textContent?.includes('Compartir'))
  }

  it('shares the scanned text and link with the native share sheet', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })

    await render('https://example.com/qr')

    expect(shareButton()).toBeDefined()
    await act(async () => { shareButton()?.click() })

    expect(share).toHaveBeenCalledWith({
      title: 'Resultado de QR',
      text: 'https://example.com/qr',
      url: 'https://example.com/qr',
    })
  })

  it('copies the content when Web Share is not available', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })

    await render('texto suelto')

    expect(shareButton()).toBeDefined()
    await act(async () => { shareButton()?.click() })

    expect(writeText).toHaveBeenCalledWith('texto suelto')
    expect(container.textContent).toContain('Contenido copiado al portapapeles')
  })

  it('downloads the scanned vCard as a .vcf named after the contact', async () => {
    await render('BEGIN:VCARD\nFN:Juan Pérez\nEND:VCARD')

    const button = Array.from(container.querySelectorAll('button'))
      .find((element) => element.textContent?.includes('Guardar como .vcf'))
    expect(button).toBeDefined()

    await act(async () => { button?.click() })

    expect(clickSpy).toHaveBeenCalledOnce()
    const anchor = clickSpy.mock.instances[0] as HTMLAnchorElement
    expect(anchor.download).toBe('Juan_Pérez.vcf')
    expect(decodeURIComponent(anchor.href)).toContain('VERSION:3.0')
  })
})
