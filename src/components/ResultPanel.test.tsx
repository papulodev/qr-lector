import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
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

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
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
})
