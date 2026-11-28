function splitLines(raw: string): string[] {
  return raw.trim().split(/\r?\n/).map((line) => line.replace(/\r$/, ''))
}

function readProperty(lines: string[], key: string): string {
  for (const line of lines) {
    const match = line.match(/^([A-Z]+)(?:;[^:]*)?:(.*)$/i)
    if (match && match[1].toUpperCase() === key) return match[2]
  }
  return ''
}

function unescapeValue(value: string): string {
  return value.replace(/\\([\\;,nN])/g, (_, char: string) => (char === 'n' || char === 'N' ? ' ' : char))
}

/** Normaliza un vCard escaneado a un archivo .vcf con CRLF y las líneas obligatorias. */
export function buildVCardFile(raw: string): string {
  const lines = splitLines(raw)
  const hasLine = (pattern: RegExp) => lines.some((line) => pattern.test(line))

  if (!hasLine(/^BEGIN:VCARD/i)) lines.unshift('BEGIN:VCARD')
  if (!hasLine(/^VERSION:/i)) {
    const beginIndex = lines.findIndex((line) => /^BEGIN:VCARD/i.test(line))
    lines.splice(beginIndex + 1, 0, 'VERSION:3.0')
  }
  if (!hasLine(/^END:VCARD/i)) lines.push('END:VCARD')

  return `${lines.join('\r\n')}\r\n`
}

/** Deriva un nombre de archivo seguro desde FN, o desde N cuando FN no está presente. */
export function getVCardFilename(raw: string): string {
  const lines = splitLines(raw)
  let name = unescapeValue(readProperty(lines, 'FN')).replace(/\s+/g, ' ').trim()

  if (!name) {
    const parts = unescapeValue(readProperty(lines, 'N')).split(';')
    name = [parts[1], parts[0]].filter(Boolean).join(' ').trim()
  }

  const printable = Array.from(name)
    .filter((char) => {
      const code = char.charCodeAt(0)
      return code >= 32 && code !== 127
    })
    .join('')

  const safeName = printable
    .replace(/[<>:"/\\|?*;]/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/^\.+|\.+$/g, '')
    .trim()

  return `${safeName || 'contacto'}.vcf`
}
