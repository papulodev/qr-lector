import { copyText } from './clipboard'

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'error'

export function buildShareData(text: string, link?: string): ShareData {
  return {
    title: 'Resultado de QR',
    text,
    ...(link ? { url: link } : {}),
  }
}

export async function shareResult(text: string, link?: string): Promise<ShareOutcome> {
  const data = buildShareData(text, link)

  if (typeof navigator.share === 'function') {
    const isShareable = typeof navigator.canShare === 'function' ? navigator.canShare(data) : true
    if (isShareable) {
      try {
        // Called before any await so the click's transient activation is preserved.
        await navigator.share(data)
        return 'shared'
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      }
    }
  }

  return (await copyText(text)) ? 'copied' : 'error'
}
