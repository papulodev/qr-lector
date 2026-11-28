import type { ContextualAction } from '../types/qr'

function getGeoActions(t: string): ContextualAction[] {
  const coord = t.slice(4).split('?')[0]
  const [rawLat, rawLng] = coord.split(',')
  if (!rawLat || !rawLng) return []

  const lat = rawLat.trim()
  const lng = rawLng.trim()
  const latitude = Number(lat)
  const longitude = Number(lng)
  if (
    !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180
  ) return []

  const pair = `${lat},${lng}`
  return [
    {
      id: 'osm',
      label: 'OpenStreetMap',
      href: `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lng)}#map=15/${encodeURIComponent(lat)}/${encodeURIComponent(lng)}`,
      target: '_blank',
    },
    {
      id: 'google-maps',
      label: 'Google Maps',
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(pair)}`,
      target: '_blank',
    },
    {
      id: 'apple-maps',
      label: 'Apple Maps',
      href: `https://maps.apple.com/?ll=${encodeURIComponent(pair)}`,
      target: '_blank',
    },
  ]
}

export function getContextualActions(data: string): ContextualAction[] {
  const t = data.trim()

  if (/^tel:/i.test(t)) {
    const value = t.slice(4).trim()
    return value ? [{ id: 'call', label: 'Llamar', href: `tel:${value}` }] : []
  }

  if (/^mailto:/i.test(t)) {
    const value = t.slice(7).trim()
    return value ? [{ id: 'email', label: 'Enviar correo', href: `mailto:${value}` }] : []
  }

  if (/^sms(?:to)?:/i.test(t)) {
    const value = t.replace(/^sms(?:to)?:/i, '').trim()
    return value ? [{ id: 'sms', label: 'Enviar SMS', href: `sms:${value}` }] : []
  }

  if (/^geo:/i.test(t)) return getGeoActions(t)

  return []
}
