import type { QRLocation, QRResult } from '../types/qr'
import {
  decodePixelsFromBuffer,
  decodeMultipleFromBuffers,
  MAX_DIMENSIONS,
  type ScaledBuffer,
} from './decodeQR.core'
import type { DecodeWorkerRequest, DecodeWorkerResponse } from './decodeQR.worker'

const WORKER_TIMEOUT_MS = 8000

type Pending = {
  resolve: (value: DecodeWorkerResponse) => void
  reject: (reason: Error) => void
  timeout: ReturnType<typeof setTimeout>
}

let worker: Worker | null = null
let requestId = 0
const pending = new Map<number, Pending>()

function clearPending(error: Error) {
  for (const [id, entry] of pending) {
    clearTimeout(entry.timeout)
    entry.reject(error)
    pending.delete(id)
  }
}

function disableWorker(error: Error) {
  if (worker) {
    worker.terminate()
    worker = null
  }
  clearPending(error)
}

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null
  if (worker) return worker
  try {
    worker = new Worker(new URL('./decodeQR.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<DecodeWorkerResponse>) => {
      const response = event.data
      const entry = pending.get(response.id)
      if (!entry) return
      clearTimeout(entry.timeout)
      pending.delete(response.id)
      entry.resolve(response)
    }
    worker.onerror = () => {
      disableWorker(new Error('El worker de decodificación falló.'))
    }
    return worker
  } catch {
    worker = null
    return null
  }
}

function callWorker<T extends DecodeWorkerResponse>(
  message: DecodeWorkerRequest,
  transfer: Transferable[],
): Promise<T> {
  const activeWorker = getWorker()
  if (!activeWorker) return Promise.reject(new Error('Worker no disponible.'))

  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => {
      pending.delete(message.id)
      disableWorker(new Error('La decodificación tardó demasiado.'))
      reject(new Error('La decodificación tardó demasiado.'))
    }, WORKER_TIMEOUT_MS)

    pending.set(message.id, {
      resolve: (value) => resolve(value as T),
      reject,
      timeout,
    })

    try {
      activeWorker.postMessage(message, transfer)
    } catch (error) {
      clearTimeout(timeout)
      pending.delete(message.id)
      disableWorker(error instanceof Error ? error : new Error('No se pudo usar el worker.'))
      reject(error instanceof Error ? error : new Error('No se pudo usar el worker.'))
    }
  })
}

export function decodePixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): QRResult | null {
  return decodePixelsFromBuffer(data, width, height)
}

export async function decodePixelsAsync(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): Promise<QRResult | null> {
  const id = ++requestId
  const bufferCopy = new Uint8ClampedArray(data)
  try {
    const response = await callWorker<DecodeWorkerResponse>(
      { id, kind: 'decodePixels', data: bufferCopy, width, height },
      [bufferCopy.buffer],
    )
    if (!response.ok) throw new Error(response.error)
    if (!('result' in response)) throw new Error('Respuesta inválida del worker.')
    return response.result
  } catch {
    // Fallback to main thread when worker is unavailable/fails/times out.
    return decodePixelsFromBuffer(data, width, height)
  }
}

function buildScaledBuffers(img: CanvasImageSource): { buffers: ScaledBuffer[]; sourceWidth: number; sourceHeight: number } {
  const imageWidth = img instanceof HTMLImageElement ? img.naturalWidth || img.width : (img as HTMLCanvasElement).width
  const imageHeight = img instanceof HTMLImageElement ? img.naturalHeight || img.height : (img as HTMLCanvasElement).height
  const maxDimension = Math.max(imageWidth, imageHeight)
  if (!maxDimension) return { buffers: [], sourceWidth: imageWidth, sourceHeight: imageHeight }

  const scales = [...new Set(MAX_DIMENSIONS.map((max) => Math.min(1, max / maxDimension)))]
  const buffers: ScaledBuffer[] = []

  for (const scale of scales) {
    const width = Math.max(1, Math.round(imageWidth * scale))
    const height = Math.max(1, Math.round(imageHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) continue

    ctx.drawImage(img, 0, 0, width, height)
    const imageData = ctx.getImageData(0, 0, width, height)
    buffers.push({ data: imageData.data, width, height, scale })
  }

  return { buffers, sourceWidth: imageWidth, sourceHeight: imageHeight }
}

export function decodeImageMultiple(img: CanvasImageSource): QRResult[] {
  const { buffers, sourceWidth, sourceHeight } = buildScaledBuffers(img)
  if (buffers.length === 0) return []
  return decodeMultipleFromBuffers(buffers, sourceWidth, sourceHeight)
}

export async function decodeImageMultipleAsync(img: CanvasImageSource): Promise<QRResult[]> {
  const { buffers, sourceWidth, sourceHeight } = buildScaledBuffers(img)
  if (buffers.length === 0) return []

  const id = ++requestId
  const transfer = buffers.map((b) => b.data.buffer)
  try {
    const response = await callWorker<DecodeWorkerResponse>(
      { id, kind: 'decodeMultiple', buffers, sourceWidth, sourceHeight },
      transfer,
    )
    if (!response.ok) throw new Error(response.error)
    if (!('results' in response)) throw new Error('Respuesta inválida del worker.')
    return response.results
  } catch {
    // Fallback: rebuild buffers (transferred ones were neutered) and decode on main thread.
    const rebuilt = buildScaledBuffers(img)
    if (rebuilt.buffers.length === 0) return []
    return decodeMultipleFromBuffers(rebuilt.buffers, rebuilt.sourceWidth, rebuilt.sourceHeight)
  }
}

export type { QRLocation, QRResult }
