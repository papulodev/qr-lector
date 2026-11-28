import { describe, it, expect } from 'vitest'
import { getContextualActions } from './contextualActions'

describe('getContextualActions', () => {
  describe('tel', () => {
    it('builds a direct call action', () => {
      expect(getContextualActions('tel:+5491112345678')).toEqual([
        { id: 'call', label: 'Llamar', href: 'tel:+5491112345678' },
      ])
    })

    it('keeps a phone number with spaces', () => {
      expect(getContextualActions('tel:+54 9 11 1234-5678')[0].href).toBe('tel:+54 9 11 1234-5678')
    })

    it('returns no action for an empty number', () => {
      expect(getContextualActions('tel:')).toEqual([])
    })
  })

  describe('mailto', () => {
    it('builds a direct email action', () => {
      expect(getContextualActions('mailto:test@example.com')).toEqual([
        { id: 'email', label: 'Enviar correo', href: 'mailto:test@example.com' },
      ])
    })

    it('preserves subject and body parameters', () => {
      const href = getContextualActions('mailto:test@example.com?subject=Hola%20Mundo&body=Mensaje')[0].href
      expect(href).toBe('mailto:test@example.com?subject=Hola%20Mundo&body=Mensaje')
    })
  })

  describe('sms', () => {
    it('builds a direct sms action', () => {
      expect(getContextualActions('sms:+5491112345678')).toEqual([
        { id: 'sms', label: 'Enviar SMS', href: 'sms:+5491112345678' },
      ])
    })

    it('normalizes smsto to sms', () => {
      expect(getContextualActions('smsto:+5491112345678')[0].href).toBe('sms:+5491112345678')
    })

    it('preserves the message body', () => {
      expect(getContextualActions('sms:+5491112345678?body=Hola%20mundo')[0].href)
        .toBe('sms:+5491112345678?body=Hola%20mundo')
    })
  })

  describe('geo', () => {
    it('offers OpenStreetMap, Google Maps and Apple Maps in new tabs', () => {
      const actions = getContextualActions('geo:-34.6037,-58.3816')
      expect(actions.map((action) => action.id)).toEqual(['osm', 'google-maps', 'apple-maps'])
      expect(actions[0].href).toBe('https://www.openstreetmap.org/?mlat=-34.6037&mlon=-58.3816#map=15/-34.6037/-58.3816')
      expect(actions[1].href).toBe('https://www.google.com/maps/search/?api=1&query=-34.6037%2C-58.3816')
      expect(actions[2].href).toBe('https://maps.apple.com/?ll=-34.6037%2C-58.3816')
      expect(actions.every((action) => action.target === '_blank')).toBe(true)
    })

    it('ignores the geo query and extra coordinates', () => {
      const actions = getContextualActions('geo:40.7128,-74.0060,15?q=NYC')
      expect(actions[1].href).toBe('https://www.google.com/maps/search/?api=1&query=40.7128%2C-74.0060')
    })

    it('returns no action when coordinates are missing', () => {
      expect(getContextualActions('geo:')).toEqual([])
      expect(getContextualActions('geo:-34.6037')).toEqual([])
    })

    it('returns no action when coordinates are not numeric', () => {
      expect(getContextualActions('geo:aca,llega')).toEqual([])
    })

    it('returns no action when coordinates are out of range', () => {
      expect(getContextualActions('geo:999,-58.3816')).toEqual([])
      expect(getContextualActions('geo:-34.6037,999')).toEqual([])
    })
  })

  describe('other payloads', () => {
    it('returns no action for web links, wifi, vCard and plain text', () => {
      expect(getContextualActions('https://example.com')).toEqual([])
      expect(getContextualActions('WIFI:T:WPA;S:MiRed;P:pass;;')).toEqual([])
      expect(getContextualActions('BEGIN:VCARD\nFN:Test\nEND:VCARD')).toEqual([])
      expect(getContextualActions('texto suelto')).toEqual([])
    })

    it('accepts case-insensitive prefixes and surrounding whitespace', () => {
      expect(getContextualActions('  TEL:+123  ')[0].href).toBe('tel:+123')
      expect(getContextualActions('MAILTO:test@example.com')[0].href).toBe('mailto:test@example.com')
      expect(getContextualActions('GEO:1,2')).toHaveLength(3)
    })
  })
})
