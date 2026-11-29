import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildShareData, shareResult } from './shareResult'

function setShare(implementation?: (data: ShareData) => Promise<void>) {
  Object.defineProperty(navigator, 'share', { value: implementation, configurable: true })
}

function setCanShare(implementation?: (data: ShareData) => boolean) {
  Object.defineProperty(navigator, 'canShare', { value: implementation, configurable: true })
}

function setWriteText(implementation: () => Promise<void>) {
  const writeText = vi.fn(implementation)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  return writeText
}

describe('shareResult', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'share')
    Reflect.deleteProperty(navigator, 'canShare')
    Reflect.deleteProperty(navigator, 'clipboard')
    Reflect.deleteProperty(document, 'execCommand')
    vi.restoreAllMocks()
  })

  it('shares the plain text and the URL of a link', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    setShare(share)
    setCanShare(() => true)

    expect(await shareResult('texto plano', 'https://example.com/qr')).toBe('shared')
    expect(share).toHaveBeenCalledWith({
      title: 'Resultado de QR',
      text: 'texto plano',
      url: 'https://example.com/qr',
    })
  })

  it('omits the url field for plain text results', () => {
    expect(buildShareData('solo texto')).toEqual({ title: 'Resultado de QR', text: 'solo texto' })
  })

  it('copies the content when Web Share is unavailable', async () => {
    setShare(undefined)
    const writeText = setWriteText(async () => {})

    expect(await shareResult('texto QR')).toBe('copied')
    expect(writeText).toHaveBeenCalledWith('texto QR')
  })

  it('copies the content when canShare rejects the payload', async () => {
    setShare(vi.fn().mockResolvedValue(undefined))
    setCanShare(() => false)
    const writeText = setWriteText(async () => {})

    expect(await shareResult('texto QR')).toBe('copied')
    expect(writeText).toHaveBeenCalledWith('texto QR')
  })

  it('copies the content when the share attempt fails', async () => {
    setShare(vi.fn().mockRejectedValue(new DOMException('blocked', 'NotAllowedError')))
    setCanShare(() => true)
    const writeText = setWriteText(async () => {})

    expect(await shareResult('texto QR')).toBe('copied')
    expect(writeText).toHaveBeenCalledWith('texto QR')
  })

  it('does not copy when the user cancels the share sheet', async () => {
    setShare(vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError')))
    setCanShare(() => true)
    const writeText = setWriteText(async () => {})

    expect(await shareResult('texto QR')).toBe('cancelled')
    expect(writeText).not.toHaveBeenCalled()
  })

  it('reports an error when neither sharing nor copying works', async () => {
    setShare(undefined)
    setWriteText(async () => { throw new Error('denied') })
    Object.defineProperty(document, 'execCommand', { value: () => false, configurable: true })

    expect(await shareResult('texto QR')).toBe('error')
  })
})
