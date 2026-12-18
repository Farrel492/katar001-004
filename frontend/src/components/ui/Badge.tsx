import React from 'react'
import { cn } from '@/lib/utils'

export type BadgeVariant =
  | 'draft'
  | 'preview'
  | 'published'
  | 'info'
  | 'warning'
  | 'danger'
  | 'brand'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  children: React.ReactNode
}

export function Badge({ variant = 'info', className, children, ...props }: BadgeProps) {
  const variantClasses: Record<BadgeVariant, string> = {
    draft: 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-strong)]',
    preview: 'bg-[var(--warning-surface)] text-[var(--warning-text)] border-[var(--warning-border)]',
    published: 'bg-[var(--success-surface)] text-[var(--success-text)] border-[var(--success-border)]',
    info: 'bg-[var(--info-surface)] text-[var(--info-text)] border-[var(--info-border)]',
    warning: 'bg-[var(--warning-surface)] text-[var(--warning-text)] border-[var(--warning-border)]',
    danger: 'bg-[var(--danger-surface)] text-[var(--danger-text)] border-[var(--danger-border)]',
    brand: 'bg-[var(--danger-surface)] text-[var(--text-main)] border-[var(--brand-red)]',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] text-xs font-semibold tracking-wide border select-none',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
