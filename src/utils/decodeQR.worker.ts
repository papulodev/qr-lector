import { decodeMultipleFromBuffers, decodePixelsFromBuffer, type ScaledBuffer } from './decodeQR.core'
import type { QRResult } from '../types/qr'

type DecodePixelsRequest = {
  id: number
  kind: 'decodePixels'
  data: Uint8ClampedArray
  width: number
  height: number
}

type DecodeMultipleRequest = {
  id: number
  kind: 'decodeMultiple'
  buffers: ScaledBuffer[]
  sourceWidth: number
  sourceHeight: number
}

export type DecodeWorkerRequest = DecodePixelsRequest | DecodeMultipleRequest

export type DecodeWorkerResponse =
  | { id: number; ok: true; result: QRResult | null }
  | { id: number; ok: true; results: QRResult[] }
  | { id: number; ok: false; error: string }

self.onmessage = (event: MessageEvent<DecodeWorkerRequest>) => {
  const message = event.data
  try {
    if (message.kind === 'decodePixels') {
      const result = decodePixelsFromBuffer(message.data, message.width, message.height)
      const response: DecodeWorkerResponse = { id: message.id, ok: true, result }
      self.postMessage(response)
      return
    }

    const results = decodeMultipleFromBuffers(message.buffers, message.sourceWidth, message.sourceHeight)
    const response: DecodeWorkerResponse = { id: message.id, ok: true, results }
    self.postMessage(response)
  } catch (error) {
    const response: DecodeWorkerResponse = {
      id: message.id,
      ok: false,
      error: error instanceof Error ? error.message : 'Error al decodificar el código QR.',
    }
    self.postMessage(response)
  }
}
