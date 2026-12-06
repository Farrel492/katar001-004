import { forwardRef, useId, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface FloatingInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'placeholder'> {
    label: string
    invalid?: boolean
}

/** Input dengan label mengambang. placeholder=" " dipakai agar :placeholder-shown bisa dideteksi. */
export const FloatingInput = forwardRef<HTMLInputElement, FloatingInputProps>(
    ({ label, invalid, className, id, ...rest }, ref) => {
        const auto = useId()
        const inputId = id ?? auto
        return (
            <div className="relative">
                <input
                    ref={ref}
                    id={inputId}
                    placeholder=" "
                    aria-invalid={invalid || undefined}
                    className={cn(
                        'peer block min-h-[56px] w-full rounded-[var(--radius-sm)] border bg-[var(--bg-base)] px-3.5 pb-1.5 pt-6 text-base text-[var(--text-main)] transition-colors focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40',
                        invalid ? 'border-[var(--danger)]' : 'border-[var(--border-hairline)]',
                        className,
                    )}
                    {...rest}
                />
                <label
                    htmlFor={inputId}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 origin-left text-base text-[var(--text-muted)] transition-all duration-150 peer-focus:top-3.5 peer-focus:scale-75 peer-focus:text-[var(--accent)] peer-[:not(:placeholder-shown)]:top-3.5 peer-[:not(:placeholder-shown)]:scale-75"
                >
                    {label}
                </label>
            </div>
        )
    },
)
FloatingInput.displayName = 'FloatingInput'