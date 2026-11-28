import { downloadDataUrl } from './qrExport'

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const dataUrl = `data:${mimeType};charset=utf-8,${encodeURIComponent(content)}`
  downloadDataUrl(dataUrl, filename)
}
