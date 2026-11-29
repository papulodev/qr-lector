import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyText } from './clipboard'

function setClipboard(value: unknown) {
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true })
}

function setExecCommand(result: boolean) {
  const execCommand = vi.fn(() => result)
  Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true })
  return execCommand
}

describe('copyText', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard')
    Reflect.deleteProperty(document, 'execCommand')
    document.body.replaceChildren()
    vi.restoreAllMocks()
  })

  it('writes the text through the Clipboard API', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    setClipboard({ writeText })

    expect(await copyText('texto QR')).toBe(true)
    expect(writeText).toHaveBeenCalledWith('texto QR')
  })

  it('falls back to execCommand when the Clipboard API rejects', async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error('denied')) })
    const execCommand = setExecCommand(true)

    expect(await copyText('texto QR')).toBe(true)
    expect(execCommand).toHaveBeenCalledWith('copy')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('falls back to execCommand when the Clipboard API is missing', async () => {
    setClipboard(undefined)
    const execCommand = setExecCommand(true)

    expect(await copyText('texto QR')).toBe(true)
    expect(execCommand).toHaveBeenCalledOnce()
  })

  it('returns false when both copy mechanisms fail', async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error('denied')) })
    const execCommand = setExecCommand(false)

    expect(await copyText('texto QR')).toBe(false)
    expect(execCommand).toHaveBeenCalledOnce()
  })
})
