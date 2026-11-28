import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadTextFile } from './fileDownload'
import { buildVCardFile, getVCardFilename } from './vcard'

describe('vcard', () => {
  let clickSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      void this
    })
  })

  afterEach(() => {
    clickSpy.mockRestore()
  })

  it('normaliza a CRLF y conserva la versión existente', () => {
    const vcard = 'BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Juan Pérez\r\nEND:VCARD'

    expect(buildVCardFile(vcard)).toBe('BEGIN:VCARD\r\nVERSION:4.0\r\nFN:Juan Pérez\r\nEND:VCARD\r\n')
  })

  it('agrega VERSION:3.0 cuando falta', () => {
    const vcard = 'BEGIN:VCARD\nFN:Juan Pérez\nEND:VCARD'

    expect(buildVCardFile(vcard)).toBe('BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Juan Pérez\r\nEND:VCARD\r\n')
  })

  it('envuelve propiedades sueltas en un vCard válido', () => {
    expect(buildVCardFile('FN:Juan\nTEL:+5491112345678')).toBe(
      'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Juan\r\nTEL:+5491112345678\r\nEND:VCARD\r\n',
    )
  })

  it('deriva el nombre del archivo desde FN y sanitiza caracteres peligrosos', () => {
    expect(getVCardFilename('FN:Juan Pérez/Admin')).toBe('Juan_Pérez_Admin.vcf')
    expect(getVCardFilename('FN:Juan\\;Pérez')).toBe('Juan_Pérez.vcf')
  })

  it('usa N cuando FN está vacío y un fallback cuando no hay nombre', () => {
    expect(getVCardFilename('N:García;María;;;')).toBe('María_García.vcf')
    expect(getVCardFilename('TEL:+5491112345678')).toBe('contacto.vcf')
  })

  it('descarga el contenido como archivo de texto sin red', () => {
    const content = 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Juan Pérez\r\nEND:VCARD\r\n'

    downloadTextFile(content, 'Juan_Pérez.vcf', 'text/vcard')

    expect(clickSpy).toHaveBeenCalledOnce()
    const anchor = clickSpy.mock.instances[0] as HTMLAnchorElement
    expect(anchor.download).toBe('Juan_Pérez.vcf')
    expect(anchor.href.startsWith('data:text/vcard;charset=utf-8,')).toBe(true)
    expect(decodeURIComponent(anchor.href)).toContain('FN:Juan Pérez')
    expect(document.body.contains(anchor)).toBe(false)
  })
})
