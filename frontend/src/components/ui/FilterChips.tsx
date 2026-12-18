import { cn } from '@/lib/utils'

interface FilterChipsProps {
    label: string
    value: string
    options: { value: string; label: string }[]
    onChange: (value: string) => void
    className?: string
}

/** Filter kategori berupa chip; di layar sempit bisa digeser ke samping. */
export function FilterChips({ label, value, options, onChange, className }: FilterChipsProps) {
    return (
        <div role="group" aria-label={label} className={cn('-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0', className)}>
            {options.map((o) => {
                const active = o.value === value
                return (
                    <button
                        key={o.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChange(o.value)}
                        className={cn(
                            'min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors',
                            active
                                ? 'border-[var(--accent)] bg-[var(--primary)] text-[var(--primary-text)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--text-main)]',
                        )}
                    >
                        {o.label}
                    </button>
                )
            })}
        </div>
    )
}