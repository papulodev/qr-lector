import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { FileInput } from '@astryxdesign/core/FileInput'
import { Grid } from '@astryxdesign/core/Grid'
import { HStack } from '@astryxdesign/core/Stack'
import { Section } from '@astryxdesign/core/Section'
import { VStack } from '@astryxdesign/core/Stack'
import { Heading, Text } from '@astryxdesign/core/Text'
import ResultPanel from '../components/ResultPanel'
import ResultsList from '../components/ResultsList'
import HistoryPanel from '../components/HistoryPanel'
import ConfirmOpenModal from '../components/ConfirmOpenModal'
import { copyText } from '../utils/clipboard'
import { decodeImageMultipleAsync } from '../utils/decodeQR'
import { parseQR } from '../utils/parseQR'
import { saveToHistory } from '../utils/history'
import type { QRResult } from '../types/qr'
import type { HistoryItem } from '../types/history'

type Preview = { img: HTMLImageElement; results: QRResult[] }
type CropRect = { x: number; y: number; w: number; h: number }
type DragMode = { kind: 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w'; startX: number; startY: number; origin: CropRect } | null

function clampCrop(rect: CropRect, imgW: number, imgH: number): CropRect {
  const min = 20
  const w = Math.max(min, Math.min(rect.w, imgW))
  const h = Math.max(min, Math.min(rect.h, imgH))
  const x = Math.max(0, Math.min(rect.x, imgW - w))
  const y = Math.max(0, Math.min(rect.y, imgH - h))
  return { x, y, w, h }
}

function ScanPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const previewRef = useRef<Preview | null>(null)
  const dragRef = useRef<DragMode>(null)

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [hasImg, setHasImg] = useState(false)
  const [previewVersion, setPreviewVersion] = useState(0)
  const [results, setResults] = useState<QRResult[]>([])
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [error, setError] = useState<string>('')
  const [copied, setCopied] = useState<string>('')
  const [pendingUrl, setPendingUrl] = useState<string>('')
  const [showModal, setShowModal] = useState(false)
  const [historyKey, setHistoryKey] = useState(0)
  const [cropMode, setCropMode] = useState(false)
  const [cropRect, setCropRect] = useState<CropRect | null>(null)

  const drawPreview = useCallback(() => {
    const preview = previewRef.current
    const cv = canvasRef.current
    if (!preview || !cv) return

    const { img, results } = preview
    const maxDim = Math.max(img.width, img.height)
    const p = Math.min(1, 800 / maxDim)
    cv.width = Math.round(img.width * p)
    cv.height = Math.round(img.height * p)
    const ctx = cv.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, cv.width, cv.height)
    ctx.drawImage(img, 0, 0, cv.width, cv.height)

    // draw crop overlay if active
    if (cropMode && cropRect) {
      const cx = cropRect.x * p
      const cy = cropRect.y * p
      const cw = cropRect.w * p
      const ch = cropRect.h * p
      ctx.save()
      ctx.fillStyle = 'rgba(0,0,0,0.45)'
      ctx.fillRect(0, 0, cv.width, cv.height)
      ctx.clearRect(cx, cy, cw, ch)
      ctx.drawImage(img, cropRect.x, cropRect.y, cropRect.w, cropRect.h, cx, cy, cw, ch)
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.strokeRect(cx, cy, cw, ch)
      // handles
      const handleSize = 10
      ctx.fillStyle = '#ffffff'
      const handles = [
        [cx, cy], [cx + cw / 2, cy], [cx + cw, cy],
        [cx, cy + ch / 2], [cx + cw, cy + ch / 2],
        [cx, cy + ch], [cx + cw / 2, cy + ch], [cx + cw, cy + ch],
      ]
      handles.forEach(([hx, hy]) => {
        ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize)
      })
      ctx.restore()
      return
    }

    if (results.length === 0) return

    const accent = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim()
      || getComputedStyle(cv).color
    ctx.lineWidth = Math.max(3, cv.width / 120)
    ctx.strokeStyle = accent

    results.forEach((result) => {
      const location = result.location
      const corners = [location.topLeftCorner, location.topRightCorner, location.bottomRightCorner, location.bottomLeftCorner]
      ctx.beginPath()
      corners.forEach((corner, index) => {
        const x = corner.x * p
        const y = corner.y * p
        if (index === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.closePath()
      ctx.stroke()
    })
  }, [cropMode, cropRect])

  useEffect(() => {
    if (hasImg) drawPreview()
  }, [hasImg, previewVersion, drawPreview])

  const getScale = useCallback((img: { width: number; height: number }) => {
    const maxDim = Math.max(img.width, img.height)
    return Math.min(1, 800 / maxDim)
  }, [])

  const scanRequestRef = useRef(0)
  const [isScanning, setIsScanning] = useState(false)

  const scanSource = useCallback(async (source: CanvasImageSource) => {
    const request = ++scanRequestRef.current
    setIsScanning(true)
    setError('')
    setCopied('')
    try {
      const decoded = await decodeImageMultipleAsync(source)
      if (request !== scanRequestRef.current) return decoded
      setResults(decoded)
      setSelectedIndex(0)
      if (decoded.length === 0) {
        setError('No encontramos un código QR en la imagen. Probá con una foto más nítida y que el QR ocupe buena parte del encuadre.')
        return decoded
      }
      decoded.forEach((result) => {
        const parsedHit = parseQR(result.data)
        saveToHistory({
          data: result.data,
          parsedType: parsedHit.type,
          parsedSub: parsedHit.sub,
          link: parsedHit.link,
        })
      })
      setHistoryKey((k) => k + 1)
      return decoded
    } catch {
      if (request !== scanRequestRef.current) return []
      setResults([])
      setSelectedIndex(0)
      setError('No se pudo leer la imagen. Probá con otra foto.')
      return []
    } finally {
      if (request === scanRequestRef.current) setIsScanning(false)
    }
  }, [])

  const processImage = useCallback(async (img: HTMLImageElement) => {
    setHasImg(true)
    setCropMode(false)
    setCropRect(null)
    previewRef.current = { img, results: [] }
    setPreviewVersion((version) => version + 1)
    const decoded = await scanSource(img)
    if (previewRef.current?.img === img) {
      previewRef.current = { img, results: decoded }
      setPreviewVersion((version) => version + 1)
    }
  }, [scanSource])

  const handleFile = useCallback((f: File) => {
    setSelectedFile(f)
    setError('')
    setCopied('')
    if (!f.type.startsWith('image/')) {
      setError('El archivo no es una imagen. Probá con PNG, JPG o WebP.')
      setResults([])
      setSelectedIndex(0)
      setHasImg(false)
      setCropMode(false)
      setCropRect(null)
      return
    }
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      processImage(img)
    }
    img.onerror = () => {
      setError('No se pudo abrir la imagen.')
      setResults([])
      setSelectedIndex(0)
      setHasImg(false)
      setCropMode(false)
      setCropRect(null)
    }
    img.src = url
  }, [processImage])

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items
      if (!items) return
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) handleFile(file)
          break
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [handleFile])

  const handleFiles = (files: File | File[] | null) => {
    const file = Array.isArray(files) ? files[0] : files
    if (file) handleFile(file)
  }

  const selectResult = (index: number) => {
    setSelectedIndex(index)
    setCopied('')
  }

  const copyContent = async () => {
    const result = results[selectedIndex]
    if (!result) return
    const ok = await copyText(result.data)
    setCopied(ok ? 'Contenido copiado' : 'No se pudo copiar. Seleccioná el texto a mano.')
  }

  const requestOpen = (url: string) => {
    setPendingUrl(url)
    setShowModal(true)
  }

  const confirmOpen = () => {
    setShowModal(false)
    if (pendingUrl) {
      window.open(pendingUrl, '_blank', 'noopener,noreferrer')
      setPendingUrl('')
    }
  }

  const cancelOpen = () => {
    setShowModal(false)
    setPendingUrl('')
  }

  const onSelectHistory = (item: HistoryItem) => {
    setResults([{ data: item.data, version: 0, location: { topLeftCorner: { x: 0, y: 0 }, topRightCorner: { x: 0, y: 0 }, bottomRightCorner: { x: 0, y: 0 }, bottomLeftCorner: { x: 0, y: 0 } } }])
    setSelectedIndex(0)
    setError('')
    setCopied('')
    setHasImg(false)
    setSelectedFile(null)
    setCropMode(false)
    setCropRect(null)
    previewRef.current = null
    const cv = canvasRef.current
    if (cv) {
      const ctx = cv.getContext('2d')
      if (ctx) ctx.clearRect(0, 0, cv.width, cv.height)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const rotateImage = useCallback((degrees: number) => {
    const preview = previewRef.current
    if (!preview) return
    const { img } = preview
    const radians = (degrees * Math.PI) / 180
    const swap = Math.abs(degrees) % 180 !== 0
    const w = swap ? img.height : img.width
    const h = swap ? img.width : img.height
    const off = document.createElement('canvas')
    off.width = w
    off.height = h
    const ctx = off.getContext('2d')
    if (!ctx) return
    ctx.translate(w / 2, h / 2)
    ctx.rotate(radians)
    ctx.drawImage(img, -img.width / 2, -img.height / 2)
    const rotated = new Image()
    rotated.onload = async () => {
      const decoded = await scanSource(rotated)
      previewRef.current = { img: rotated, results: decoded }
      setCropMode(false)
      setCropRect(null)
      setPreviewVersion((v) => v + 1)
    }
    rotated.src = off.toDataURL('image/png')
  }, [scanSource])

  const enterCrop = useCallback(() => {
    const preview = previewRef.current
    if (!preview) return
    const { img } = preview
    const marginX = img.width * 0.05
    const marginY = img.height * 0.05
    setCropRect({ x: marginX, y: marginY, w: img.width - marginX * 2, h: img.height - marginY * 2 })
    setCropMode(true)
  }, [])

  const cancelCrop = useCallback(() => {
    setCropMode(false)
    setCropRect(null)
  }, [])

  const applyCrop = useCallback(() => {
    const preview = previewRef.current
    if (!preview || !cropRect) return
    const { img } = preview
    const rect = clampCrop(cropRect, img.width, img.height)
    const off = document.createElement('canvas')
    off.width = Math.max(1, Math.round(rect.w))
    off.height = Math.max(1, Math.round(rect.h))
    const ctx = off.getContext('2d')
    if (!ctx) return
    ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h, 0, 0, off.width, off.height)
    const cropped = new Image()
    cropped.onload = async () => {
      const decoded = await scanSource(cropped)
      previewRef.current = { img: cropped, results: decoded }
      setCropMode(false)
      setCropRect(null)
      setHasImg(true)
      setPreviewVersion((v) => v + 1)
    }
    cropped.src = off.toDataURL('image/png')
  }, [cropRect, scanSource])

  const pointInRect = (px: number, py: number, r: CropRect) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h

  const hitHandle = (px: number, py: number, r: CropRect, pad: number) => {
    const near = (ax: number, ay: number) => Math.abs(px - ax) <= pad && Math.abs(py - ay) <= pad
    const { x, y, w, h } = r
    if (near(x, y)) return 'nw'
    if (near(x + w, y)) return 'ne'
    if (near(x, y + h)) return 'sw'
    if (near(x + w, y + h)) return 'se'
    if (near(x + w / 2, y)) return 'n'
    if (near(x + w / 2, y + h)) return 's'
    if (near(x, y + h / 2)) return 'w'
    if (near(x + w, y + h / 2)) return 'e'
    return null
  }

  const toImagePoint = (clientX: number, clientY: number) => {
    const cv = canvasRef.current
    const preview = previewRef.current
    if (!cv || !preview) return null
    const rect = cv.getBoundingClientRect()
    const scaleX = cv.width / rect.width
    const scaleY = cv.height / rect.height
    const canvasX = (clientX - rect.left) * scaleX
    const canvasY = (clientY - rect.top) * scaleY
    const p = getScale(preview.img)
    return { x: canvasX / p, y: canvasY / p }
  }

  const onCropPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!cropMode || !cropRect) return
    const pt = toImagePoint(e.clientX, e.clientY)
    if (!pt) return
    const pad = 10 / getScale(previewRef.current!.img)
    const handle = hitHandle(pt.x, pt.y, cropRect, pad)
    if (handle) {
      dragRef.current = { kind: handle, startX: pt.x, startY: pt.y, origin: { ...cropRect } }
    } else if (pointInRect(pt.x, pt.y, cropRect)) {
      dragRef.current = { kind: 'move', startX: pt.x, startY: pt.y, origin: { ...cropRect } }
    } else {
      // start new rect
      dragRef.current = { kind: 'se', startX: pt.x, startY: pt.y, origin: { x: pt.x, y: pt.y, w: 1, h: 1 } }
      setCropRect({ x: pt.x, y: pt.y, w: 1, h: 1 })
    }
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
  }

  const onCropPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    const preview = previewRef.current
    if (!drag || !preview || !cropMode) return
    const pt = toImagePoint(e.clientX, e.clientY)
    if (!pt) return
    const dx = pt.x - drag.startX
    const dy = pt.y - drag.startY
    const o = drag.origin
    let next: CropRect = { ...o }
    if (drag.kind === 'move') {
      next = { ...o, x: o.x + dx, y: o.y + dy }
    } else if (drag.kind === 'nw') {
      next = { x: o.x + dx, y: o.y + dy, w: o.w - dx, h: o.h - dy }
    } else if (drag.kind === 'ne') {
      next = { x: o.x, y: o.y + dy, w: o.w + dx, h: o.h - dy }
    } else if (drag.kind === 'sw') {
      next = { x: o.x + dx, y: o.y, w: o.w - dx, h: o.h + dy }
    } else if (drag.kind === 'se') {
      next = { x: o.x, y: o.y, w: o.w + dx, h: o.h + dy }
    } else if (drag.kind === 'n') {
      next = { x: o.x, y: o.y + dy, w: o.w, h: o.h - dy }
    } else if (drag.kind === 's') {
      next = { x: o.x, y: o.y, w: o.w, h: o.h + dy }
    } else if (drag.kind === 'w') {
      next = { x: o.x + dx, y: o.y, w: o.w - dx, h: o.h }
    } else if (drag.kind === 'e') {
      next = { x: o.x, y: o.y, w: o.w + dx, h: o.h }
    }
    // normalize negative sizes
    if (next.w < 0) { next.x = next.x + next.w; next.w = Math.abs(next.w) }
    if (next.h < 0) { next.y = next.y + next.h; next.h = Math.abs(next.h) }
    setCropRect(clampCrop(next, preview.img.width, preview.img.height))
  }

  const onCropPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = null
    ;(e.target as HTMLElement).releasePointerCapture?.(e.pointerId)
  }

  const onCropKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (!cropMode || !cropRect || !previewRef.current) return
    const step = e.shiftKey ? 20 : 5
    let next = { ...cropRect }
    const key = e.key
    if (key === 'ArrowLeft') { e.preventDefault(); next = e.altKey ? { ...next, w: next.w - step } : { ...next, x: next.x - step } }
    else if (key === 'ArrowRight') { e.preventDefault(); next = e.altKey ? { ...next, w: next.w + step } : { ...next, x: next.x + step } }
    else if (key === 'ArrowUp') { e.preventDefault(); next = e.altKey ? { ...next, h: next.h - step } : { ...next, y: next.y - step } }
    else if (key === 'ArrowDown') { e.preventDefault(); next = e.altKey ? { ...next, h: next.h + step } : { ...next, y: next.y + step } }
    else if (key === 'Enter') { e.preventDefault(); applyCrop(); return }
    else if (key === 'Escape') { e.preventDefault(); cancelCrop(); return }
    else return
    setCropRect(clampCrop(next, previewRef.current.img.width, previewRef.current.img.height))
  }

  const selectedResult = results[selectedIndex] ?? null
  const parsed = selectedResult ? parseQR(selectedResult.data) : null

  return (
    <VStack gap={6}>
      <VStack gap={2} maxWidth="70ch">
        <Heading level={1}>Lector de QR</Heading>
        <Text as="p" type="large" color="secondary">
          Cargá una imagen con un código QR y mirá qué contiene. Todo se procesa en tu navegador: la imagen no
          se sube a ningún servidor. Se detectan múltiples códigos QR en la misma imagen y se guardan en el historial para que puedas revisarlos más tarde.
        </Text>
      </VStack>

      <Grid columns={{ minWidth: 320, max: 2 }} gap={4} align="start">
        <VStack gap={4}>
          <FileInput
            label="Imagen con código QR"
            value={selectedFile}
            onChange={handleFiles}
            accept="image/*"
            mode="dropzone"
            description="Arrastrá una imagen, elegila o pegala con Ctrl+V."
            status={error ? { type: 'error', message: error } : undefined}
            statusVariant="detached"
            width="100%"
          />

          {hasImg && (
            <Section padding={4} aria-label="Vista previa de la imagen">
              <VStack gap={3} hAlign="center">
                {isScanning && (
                  <Text type="supporting" color="secondary" role="status" aria-live="polite">
                    Escaneando imagen...
                  </Text>
                )}
                <canvas
                  data-qr-canvas=""
                  ref={canvasRef}
                  aria-label="Vista previa de la imagen cargada"
                  tabIndex={cropMode ? 0 : -1}
                  onPointerDown={onCropPointerDown}
                  onPointerMove={onCropPointerMove}
                  onPointerUp={onCropPointerUp}
                  onPointerLeave={onCropPointerUp}
                  onKeyDown={onCropKeyDown}
                  style={{ maxWidth: '100%', height: 'auto', touchAction: cropMode ? 'none' : 'auto', cursor: cropMode ? 'crosshair' : 'default', outline: cropMode ? '2px solid var(--color-accent, currentColor)' : 'none', outlineOffset: '2px' }}
                />
                <HStack gap={2} wrap="wrap" hAlign="center">
                  <Button label="Rotar -90°" onClick={() => rotateImage(-90)} aria-label="Rotar imagen 90 grados a la izquierda" />
                  <Button label="Rotar +90°" onClick={() => rotateImage(90)} aria-label="Rotar imagen 90 grados a la derecha" />
                  {!cropMode ? (
                    <Button label="Recortar" onClick={enterCrop} aria-label="Activar recorte de imagen" />
                  ) : (
                    <>
                      <Button label="Escanear recorte" variant="primary" onClick={applyCrop} aria-label="Escanear área recortada" />
                      <Button label="Cancelar recorte" onClick={cancelCrop} aria-label="Cancelar recorte" />
                    </>
                  )}
                </HStack>
                {cropMode && (
                  <Text type="supporting" color="secondary" role="status" aria-live="polite">
                    Arrastrá para ajustar el área. Usá "Escanear recorte" para leer solo esa zona.
                  </Text>
                )}
              </VStack>
            </Section>
          )}
        </VStack>
        <VStack gap={4}>
          {results.length > 0 && (
            <ResultsList results={results} selectedIndex={selectedIndex} onSelect={selectResult} />
          )}
          <ResultPanel result={selectedResult} error={error} parsed={parsed} copied={copied} onCopy={copyContent} onRequestOpen={requestOpen} />
        </VStack>
      </Grid>

      <HistoryPanel key={historyKey} onSelect={onSelectHistory} />

      <ConfirmOpenModal url={pendingUrl} open={showModal} onConfirm={confirmOpen} onCancel={cancelOpen} />
    </VStack>
  )
}

export default ScanPage
