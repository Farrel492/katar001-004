import React from 'react'
import { cn } from '@/lib/utils'

export interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string
  value: string | number
  description?: string
  icon?: React.ReactNode
  trend?: {
    label: string
    isPositive?: boolean
  }
  featured?: boolean
}

export function StatCard({
  title,
  value,
  description,
  icon,
  trend,
  featured = false,
  className,
  ...props
}: StatCardProps) {
  return (
    <div
      className={cn(
        'p-6 rounded-2xl border transition-all duration-200',
        featured
          ?'bg-[var(--bg-elevated)] border-[var(--border-strong)] shadow-md'
          : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] shadow-sm',
        className,
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-medium text-[var(--text-muted)] tracking-wide">
            {title}
          </span>
          {icon && (
          <div className="w-10 h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--accent)] shrink-0">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3">
        <div className="text-2xl sm:text-3xl font-extrabold text-[var(--text-main)] tabular-nums tracking-tight">
          {value}
        </div>
        {(description || trend) && (
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            {trend && (
              <span
                className={cn(
                  'text-xs font-semibold px-2 py-0.5 rounded-md inline-flex items-center',
                  trend.isPositive
                    ? 'bg-[var(--success-surface)] text-[var(--success-text)]'
                    : 'bg-[var(--danger-surface)] text-[var(--danger-text)]',
                )}
              >
                {trend.label}
              </span>
            )}
            {description && (
              <span className="text-xs text-[var(--text-muted)]">{description}</span>
            )}
          </div>
        )}
      </div>
    </div>
          )
          }
