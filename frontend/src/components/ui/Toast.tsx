import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastProps {
  message: string | null
  type?: ToastType
  onDismiss: () => void
  className?: string
}

export function Toast({ message, type = 'success', onDismiss, className }: ToastProps) {
  if (!message) return null

  const styles: Record<ToastType, string> = {
    success: 'bg-[var(--success-surface)] border-[var(--success-border)] text-[var(--success-text)]',
    error: 'bg-[var(--danger-surface)] border-[var(--danger-border)] text-[var(--danger-text)]',
    info: 'bg-[var(--info-surface)] border-[var(--info-border)] text-[var(--info-text)]',
  }

  const Icon = type === 'success' ? CheckCircle2 : type === 'error' ? AlertTriangle : Info
  const iconColor =
    type === 'success' ? 'text-[var(--success)]' : type === 'error' ? 'text-[var(--danger)]' : 'text-[var(--accent)]'

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={cn(
        'p-4 rounded-xl border text-sm flex items-center justify-between gap-3 shadow-lg',
        styles[type],
        className,
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className={cn('w-5 h-5 shrink-0', iconColor)} aria-hidden="true" />
        <span className="break-words">{message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="min-w-[44px] min-h-[44px] -my-2 -mr-2 flex items-center justify-center rounded-lg hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer"
        aria-label="Tutup pemberitahuan"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}
