import React, { useRef } from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './Button'

export interface ConfirmDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: React.ReactNode
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'primary' | 'danger'
  isLoading?: boolean
  errorMessage?: string | null
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  variant = 'danger',
  isLoading = false,
  errorMessage = null,
}: ConfirmDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      closeOnOverlayClick={!isLoading}
      initialFocusRef={cancelButtonRef}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={
              variant === 'danger'
                ? 'soft-shake w-10 h-10 rounded-xl bg-[var(--danger-surface)] border border-[var(--danger-border)] text-[var(--danger)] flex items-center justify-center shrink-0'
                : 'w-10 h-10 rounded-xl bg-[var(--warning-surface)] border border-[var(--warning-border)] text-[var(--accent)] flex items-center justify-center shrink-0'
            }
          >
            {variant === 'danger' ? (
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Info className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="text-sm text-[var(--text-muted)] leading-relaxed">{description}</div>
        </div>

        {errorMessage && (
          <div
            className="p-3 rounded-xl bg-[var(--danger-surface)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs flex items-start gap-2"
            role="alert"
          >
            <AlertTriangle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--border-hairline)]">
          <Button
            ref={cancelButtonRef}
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={variant === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            isLoading={isLoading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal >
  )
}
