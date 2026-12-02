import { useEffect, useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import { Minus, Plus, Loader2 } from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './Button'

export interface ImageCropperProps {
  isOpen: boolean
  imageSrc: string | null
  aspect: number
  title?: string
  fileName?: string
  onCancel: () => void
  onConfirm: (croppedFile: File) => void | Promise<void>
}

const MAX_OUTPUT_DIMENSION = 1600
const OUTPUT_QUALITY = 0.9

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Berkas gambar tidak valid atau rusak.'))
    img.src = src
  })
}

async function createCroppedJpegFile(
  imageSrc: string,
  cropPixels: Area,
  originalName: string,
): Promise<File> {
  const image = await loadImage(imageSrc)

  const srcWidth = Math.max(1, Math.round(cropPixels.width))
  const srcHeight = Math.max(1, Math.round(cropPixels.height))
  const maxSide = Math.max(srcWidth, srcHeight)
  const scale = maxSide > MAX_OUTPUT_DIMENSION ? MAX_OUTPUT_DIMENSION / maxSide : 1

  const outWidth = Math.max(1, Math.round(srcWidth * scale))
  const outHeight = Math.max(1, Math.round(srcHeight * scale))

  const canvas = document.createElement('canvas')
  canvas.width = outWidth
  canvas.height = outHeight

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Peramban tidak mendukung pemrosesan gambar kanvas.')
  }

  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    image,
    cropPixels.x,
    cropPixels.y,
    cropPixels.width,
    cropPixels.height,
    0,
    0,
    outWidth,
    outHeight,
  )

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', OUTPUT_QUALITY),
  )

  if (!blob) {
    throw new Error('Gagal menghasilkan berkas gambar hasil potong.')
  }

  const baseName = originalName.replace(/\.[^/.]+$/, '') || 'gambar'
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' })
}

export function ImageCropper({
  isOpen,
  imageSrc,
  aspect,
  title = 'Sesuaikan & Potong Gambar',
  fileName = 'gambar.jpg',
  onCancel,
  onConfirm,
}: ImageCropperProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setCrop({ x: 0, y: 0 })
      setZoom(1)
      setCroppedAreaPixels(null)
      setIsProcessing(false)
      setErrorMsg(null)
    }
  }, [isOpen, imageSrc, aspect])

  const adjustZoom = (delta: number) => {
    setZoom((prev) => {
      const next = Math.round((prev + delta) * 100) / 100
      return Math.min(3, Math.max(1, next))
    })
  }

  const handleConfirm = async () => {
    if (!imageSrc || !croppedAreaPixels) return
    setIsProcessing(true)
    setErrorMsg(null)

    try {
      const croppedFile = await createCroppedJpegFile(imageSrc, croppedAreaPixels, fileName)
      await onConfirm(croppedFile)
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses gambar.')
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen && Boolean(imageSrc)}
      onClose={() => {
        if (!isProcessing) onCancel()
      }}
      title={title}
      size="lg"
      closeOnOverlayClick={!isProcessing}
    >
      <div className="space-y-4">
        {imageSrc && (
          <div className="relative w-full h-72 sm:h-96 bg-black rounded-xl overflow-hidden border border-[var(--border-strong)]">
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              minZoom={1}
              maxZoom={3}
              aspect={aspect}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={(_, areaPixels) => setCroppedAreaPixels(areaPixels)}
            />
          </div>
        )}

        {/* Kontrol Perbesaran (Slider + Tombol Keyboard) */}
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => adjustZoom(-0.15)}
              disabled={zoom <= 1 || isProcessing}
              className="min-w-[44px] min-h-[44px] px-0 shrink-0"
              aria-label="Perkecil gambar"
              title="Perkecil"
            >
              <Minus className="w-4 h-4" aria-hidden="true" />
            </Button>

            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              disabled={isProcessing}
              aria-label="Perbesaran gambar"
              className="flex-1 h-2 accent-[var(--primary)] cursor-pointer"
            />

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => adjustZoom(0.15)}
              disabled={zoom >= 3 || isProcessing}
              className="min-w-[44px] min-h-[44px] px-0 shrink-0"
              aria-label="Perbesar gambar"
              title="Perbesar"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </Button>

            <span className="text-xs font-semibold text-[var(--text-muted)] tabular-nums w-11 text-right shrink-0">
              {zoom.toFixed(1)}x
            </span>
          </div>

          <p className="text-xs text-[var(--text-muted)]">
            Geser gambar untuk memposisikan objek. Gunakan slider, tombol -/+, atau cubit layar untuk memperbesar.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)]"
          >
            {errorMsg}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-hairline)]">
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={isProcessing}
            className="min-h-[44px]"
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => void handleConfirm()}
            disabled={!croppedAreaPixels || isProcessing}
            className="min-h-[44px]"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                Memproses...
              </>
            ) : (
              'Pakai'
            )}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
