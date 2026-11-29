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
    preview: 'bg-amber-950/50 text-[var(--primary)] border-[var(--primary)]/40',
    published: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/70',
    info: 'bg-[var(--bg-elevated)] text-[var(--primary)] border-[var(--border-strong)]',
    warning: 'bg-amber-950/60 text-[var(--highlight-yellow)] border-amber-500/50',
    danger: 'bg-red-950/60 text-[var(--danger-text)] border-red-800/70',
    brand: 'bg-red-950/40 text-red-200 border-[var(--brand-red)]/60',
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
