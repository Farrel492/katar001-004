import React from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './Button'

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string
  message: string
  onRetry?: () => void
  retryLabel?: string
}

export function ErrorState({
  title = 'Terjadi Kesalahan',
  message,
  onRetry,
  retryLabel = 'Coba Lagi',
  className,
  ...props
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-[var(--radius-lg)] bg-[var(--danger-surface)]/50 border border-[var(--danger-border)] text-[var(--text-main)]',
        className,
      )}
      {...props}
    >
      <div className="w-12 h-12 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-border)] flex items-center justify-center text-[var(--danger)] mb-4">
        <AlertCircle className="w-7 h-7" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-bold text-[var(--danger-text)]">{title}</h3>
      <p className="mt-1.5 text-sm text-[var(--text-muted)] max-w-md">{message}</p>
      {onRetry && (
        <div className="mt-6">
          <Button variant="secondary" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  )
}
