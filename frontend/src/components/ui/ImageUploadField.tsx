import React, { useEffect, useId, useRef, useState } from 'react'
import { Image as ImageIcon, Upload, Trash2, Loader2, AlertTriangle } from 'lucide-react'
import { Button } from './Button'
import { ImageCropper } from './ImageCropper'
import { cn } from '@/lib/utils'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE_BYTES = 2 * 1024 * 1024 // 2 MB

export type ImageUploadAspect = 'square' | 'wide' | '1:1' | '16:9'

export interface ImageUploadFieldProps {
  label: string
  currentUrl: string | null
  onUpload: (file: File) => Promise<void>
  onDelete?: () => Promise<void>
  helperText?: string
  disabled?: boolean
  aspect?: ImageUploadAspect
  fallbackText?: string
}

function getAspectRatioNumber(aspect?: ImageUploadAspect): number | null {
  if (!aspect) return null
  if (aspect === 'wide' || aspect === '16:9') return 16 / 9
  return 1
}

function verifyReadableImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('Berkas bukan gambar yang valid atau rusak.'))
    img.src = url
  })
}

export function ImageUploadField({
  label,
  currentUrl,
  onUpload,
  onDelete,
  helperText = 'Format: JPG, PNG, atau WebP. Maksimal 2 MB.',
  disabled = false,
  aspect,
  fallbackText,
}: ImageUploadFieldProps) {
  const inputId = useId()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [cropSource, setCropSource] = useState<{ url: string; fileName: string } | null>(null)

  const cropAspect = getAspectRatioNumber(aspect)
  const isWidePreview = aspect === 'wide' || aspect === '16:9'

  useEffect(() => {
    return () => {
      if (cropSource?.url) {
        URL.revokeObjectURL(cropSource.url)
      }
    }
  }, [cropSource])

  const closeCropper = () => {
    setCropSource((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url)
      return null
    })
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setLocalError(null)

    if (!ALLOWED_TYPES.includes(file.type)) {
      setLocalError('Format berkas harus JPG, PNG, atau WebP.')
      return
    }

    if (file.size > MAX_SIZE_BYTES) {
      setLocalError('Ukuran berkas tidak boleh melebihi 2 MB.')
      return
    }

    if (cropAspect !== null) {
      const objectUrl = URL.createObjectURL(file)
      try {
        await verifyReadableImage(objectUrl)
        setCropSource({ url: objectUrl, fileName: file.name })
      } catch (err: unknown) {
        URL.revokeObjectURL(objectUrl)
        setLocalError(err instanceof Error ? err.message : 'Berkas gambar tidak dapat dibaca.')
      }
      return
    }

    setIsUploading(true)
    try {
      await onUpload(file)
    } catch (err: unknown) {
      setLocalError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleCropConfirm = async (croppedFile: File) => {
    if (croppedFile.size > MAX_SIZE_BYTES) {
      throw new Error('Hasil potong melebihi batas ukuran 2 MB.')
    }

    setIsUploading(true)
    try {
      await onUpload(croppedFile)
      closeCropper()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah gambar.'
      setLocalError(msg)
      throw new Error(msg)
    } finally {
      setIsUploading(false)
    }
  }

  const handleDelete = async () => {
    if (!onDelete) return
    setLocalError(null)
    setIsDeleting(true)
    try {
      await onDelete()
    } catch (err: unknown) {
      setLocalError(err instanceof Error ? err.message : 'Gagal menghapus gambar.')
    } finally {
      setIsDeleting(false)
    }
  }

  const isBusy = isUploading || isDeleting || disabled

  return (
    <div className="space-y-2.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-[var(--text-main)]">
        {label}
      </label>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)]">
        {/* Pratinjau */}
        <div
          className={cn(
            'rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] overflow-hidden flex items-center justify-center shrink-0',
            isWidePreview ? 'w-36 aspect-video' : 'w-24 h-24',
          )}
        >
          {currentUrl ? (
            <img
              src={currentUrl}
              alt={label}
              className="w-full h-full object-cover"
            />
          ) : fallbackText ? (
            <span className="text-xl font-bold text-[var(--text-muted)] select-none">
              {fallbackText}
            </span>
          ) : (
            <ImageIcon className="w-8 h-8 text-[var(--text-faint)]" aria-hidden="true" />
          )}
        </div>

        {/* Kontrol Unggah & Hapus */}
        <div className="flex-1 space-y-2">
          <input
            ref={fileInputRef}
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            disabled={isBusy}
            className="sr-only"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Mengunggah...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-2" />
                  {currentUrl ? 'Ganti Gambar' : 'Pilih Gambar'}
                </>
              )}
            </Button>

            {currentUrl && onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="md"
                disabled={isBusy}
                onClick={handleDelete}
                className="text-[var(--danger)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-surface)] min-h-[44px]"
              >
                {isDeleting ? (
                  <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4 mr-1.5" />
                )}
                Hapus
              </Button>
            )}
          </div>

          <p className="text-xs text-[var(--text-muted)]">{helperText}</p>
        </div>
      </div>

      {localError && (
        <div className="flex items-start gap-2 text-xs text-[var(--danger)] font-medium" role="alert">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{localError}</span>
        </div>
      )}

      {cropAspect !== null && (
        <ImageCropper
          isOpen={Boolean(cropSource)}
          imageSrc={cropSource?.url ?? null}
          aspect={cropAspect}
          title={`Potong ${label}`}
          fileName={cropSource?.fileName}
          onCancel={closeCropper}
          onConfirm={handleCropConfirm}
        />
      )}
    </div>
  )
}
