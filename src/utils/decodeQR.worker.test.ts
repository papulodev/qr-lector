import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mockJsQR = vi.fn()
vi.mock('jsqr', () => ({ default: (...args: unknown[]) => mockJsQR(...args) }))

class FakeWorker {
  static instances: FakeWorker[] = []
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  posted: unknown[] = []
  terminated = false

  constructor(..._args: unknown[]) {
    void _args
    FakeWorker.instances.push(this)
  }

  postMessage(message: unknown) {
    this.posted.push(message)
  }

  terminate() {
    this.terminated = true
  }

  emitMessage(data: unknown) {
    this.onmessage?.({ data } as MessageEvent<unknown>)
  }

  emitError() {
    this.onerror?.(new ErrorEvent('error'))
  }
}

function locationAt(x: number, y: number, size: number) {
  return {
    topLeftCorner: { x, y },
    topRightCorner: { x: x + size, y },
    bottomRightCorner: { x: x + size, y: y + size },
    bottomLeftCorner: { x, y: y + size },
  }
}

class FakeImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  naturalWidth: number
  naturalHeight: number
  width: number
  height: number
  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    this.naturalWidth = width
    this.naturalHeight = height
  }
  set src(_value: string) {
    queueMicrotask(() => this.onload?.())
  }
}

describe('decodeQR async worker', () => {
  beforeEach(() => {
    vi.resetModules()
    mockJsQR.mockReset()
    FakeWorker.instances = []
    vi.stubGlobal('Worker', FakeWorker as unknown as typeof Worker)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
      () =>
        ({
          drawImage: vi.fn(),
          getImageData: vi.fn((_x: number, _y: number, width: number, height: number) => ({
            data: new Uint8ClampedArray(width * height * 4),
            width,
            height,
          })),
        }) as unknown as CanvasRenderingContext2D,
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('usa el worker para decodificar pixeles', async () => {
    const { decodePixelsAsync } = await import('./decodeQR')
    const promise = decodePixelsAsync(new Uint8ClampedArray(16), 2, 2)
    expect(FakeWorker.instances).toHaveLength(1)
    const worker = FakeWorker.instances[0]
    const msg = worker.posted[0] as { id: number; kind: string }
    expect(msg.kind).toBe('decodePixels')
    worker.emitMessage({ id: msg.id, ok: true, result: { data: 'hola', version: 1, location: locationAt(0, 0, 2) } })
    await expect(promise).resolves.toMatchObject({ data: 'hola' })
  })

  it('hace fallback al hilo principal cuando el worker falla', async () => {
    mockJsQR.mockReturnValue({ data: 'fallback', version: 1, location: locationAt(0, 0, 2) })
    const { decodePixelsAsync } = await import('./decodeQR')
    const promise = decodePixelsAsync(new Uint8ClampedArray(16), 2, 2)
    const worker = FakeWorker.instances[0]
    worker.emitError()
    await expect(promise).resolves.toMatchObject({ data: 'fallback' })
  })

  it('hace fallback al hilo principal cuando no hay Worker', async () => {
    vi.stubGlobal('Worker', undefined)
    mockJsQR.mockReturnValue({ data: 'sin-worker', version: 1, location: locationAt(0, 0, 2) })
    const { decodePixelsAsync } = await import('./decodeQR')
    await expect(decodePixelsAsync(new Uint8ClampedArray(16), 2, 2)).resolves.toMatchObject({ data: 'sin-worker' })
  })

  it('usa el worker para decodificar una imagen y devuelve resultados', async () => {
    const { decodeImageMultipleAsync } = await import('./decodeQR')
    const promise = decodeImageMultipleAsync(new FakeImage(400, 400) as unknown as HTMLImageElement)
    const worker = FakeWorker.instances[0]
    const msg = worker.posted[0] as { id: number; kind: string; buffers: unknown[] }
    expect(msg.kind).toBe('decodeMultiple')
    expect(msg.buffers.length).toBeGreaterThan(0)
    worker.emitMessage({
      id: msg.id,
      ok: true,
      results: [{ data: 'https://uno.example', version: 2, location: locationAt(0, 0, 10) }],
    })
    await expect(promise).resolves.toEqual([
      { data: 'https://uno.example', version: 2, location: locationAt(0, 0, 10) },
    ])
  })

  it('hace fallback cuando el worker responde con error', async () => {
    mockJsQR
      .mockReturnValueOnce({ data: 'main-thread', version: 2, location: locationAt(0, 0, 10) })
      .mockReturnValue(null)
    const { decodeImageMultipleAsync } = await import('./decodeQR')
    const promise = decodeImageMultipleAsync(new FakeImage(400, 400) as unknown as HTMLImageElement)
    const worker = FakeWorker.instances[0]
    const msg = worker.posted[0] as { id: number }
    worker.emitMessage({ id: msg.id, ok: false, error: 'boom' })
    const results = await promise
    expect(results.map((r) => r.data)).toEqual(['main-thread'])
  })

  it('hace fallback cuando el worker tarda demasiado (timeout)', async () => {
    vi.useFakeTimers()
    mockJsQR.mockReturnValue({ data: 'timeout-fallback', version: 1, location: locationAt(0, 0, 10) })
    const { decodeImageMultipleAsync } = await import('./decodeQR')
    const promise = decodeImageMultipleAsync(new FakeImage(400, 400) as unknown as HTMLImageElement)
    // no worker response
    await vi.advanceTimersByTimeAsync(9000)
    const results = await promise
    expect(results[0]?.data).toBe('timeout-fallback')
    const worker = FakeWorker.instances[0]
    expect(worker.terminated).toBe(true)
    vi.useRealTimers()
  })
})
