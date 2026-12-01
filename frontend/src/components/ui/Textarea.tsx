import React, { useId } from 'react'
import { cn } from '@/lib/utils'

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  helperText?: string
  errorMessage?: string
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, helperText, errorMessage, id, className, rows = 4, ...props }, ref) => {
    const generatedId = useId()
    const textareaId = id || generatedId
    const helperId = `${textareaId}-helper`
    const errorId = `${textareaId}-error`

    const hasError = Boolean(errorMessage)
    const describedBy = [
      hasError ? errorId : null,
      helperText ? helperId : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-sm font-medium text-[var(--text-main)] select-none"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className={cn(
            'w-full px-3.5 py-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-base)] text-[var(--text-main)] border text-base sm:text-sm transition-colors duration-150',
            'placeholder:text-[var(--text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent min-h-[44px]',
            hasError
              ? 'border-[var(--danger)] focus:ring-[var(--danger)]'
              : 'border-[var(--border-strong)] hover:border-[var(--text-muted)]',
        className,
          )}
        {...props}
        />
        {helperText && !hasError && (
            <p id={helperId} className="text-xs text-[var(--text-muted)]">
              {helperText}
            </p>
        )}
            {hasError && (
              <p id={errorId} className="text-xs text-[var(--danger)] font-medium">
                {errorMessage}
              </p>
            )}
          </div>
        )
        },
        )

        Textarea.displayName = 'Textarea'
