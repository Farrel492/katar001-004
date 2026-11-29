import React from 'react'
import { cn } from '@/lib/utils'

export interface PageHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string
  description?: string
  badge?: React.ReactNode
  actions?: React.ReactNode
}

export function PageHeader({
  title,
  description,
  badge,
  actions,
  className,
  ...props
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 mb-8 border-b border-[var(--border-hairline)]',
        className,
      )}
      {...props}
    >
      <div>
        <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-main)]">
              {title}
            </h1>
            {badge}
        </div>
        {description && (
            <p className="mt-1.5 text-sm sm:text-base text-[var(--text-muted)] max-w-2xl leading-relaxed">
              {description}
            </p>
        )}
          </div>
      {actions && (
          <div className="flex items-center gap-3 shrink-0">{actions}</div>
        )}
      </div>
      )
}
