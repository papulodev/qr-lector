export type QRLocation = {
  topLeftCorner: { x: number; y: number }
  topRightCorner: { x: number; y: number }
  bottomRightCorner: { x: number; y: number }
  bottomLeftCorner: { x: number; y: number }
}

export type QRResult = {
  data: string
  version: number
  location: QRLocation
}

export type ContextualAction = {
  id: string
  label: string
  href: string
  target?: '_blank'
}

export type DownloadableResult = {
  id: string
  label: string
  filename: string
  mimeType: string
  content: string
}

export type ParsedResult = {
  type: string
  sub: string
  fields: Array<[string, string]>
  actions: ContextualAction[]
  download?: DownloadableResult
  link?: string
  notes?: string[]
}
