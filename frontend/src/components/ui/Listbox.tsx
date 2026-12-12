import { useEffect, useId, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ListboxOption {
    value: string
    label: string
}

interface ListboxProps {
    label: string
    value: string
    options: ListboxOption[]
    onChange: (value: string) => void
    className?: string
    disabled?: boolean
}

/** Pilihan kustom: tombol besar + daftar ber-style, bisa dipakai keyboard. */
export function Listbox({ label, value, options, onChange, className, disabled }: ListboxProps) {
    const id = useId()
    const [open, setOpen] = useState(false)
    const [active, setActive] = useState(0)
    const rootRef = useRef<HTMLDivElement | null>(null)
    const selectedIdx = Math.max(0, options.findIndex((o) => o.value === value))
    const selected = options[selectedIdx]

    useEffect(() => {
        if (!open) return
        const onDown = (e: MouseEvent | TouchEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener('mousedown', onDown)
        document.addEventListener('touchstart', onDown)
        return () => {
            document.removeEventListener('mousedown', onDown)
            document.removeEventListener('touchstart', onDown)
        }
    }, [open])

    const openList = () => {
        setActive(selectedIdx)
        setOpen(true)
    }
    const choose = (i: number) => {
        onChange(options[i].value)
        setOpen(false)
    }

    const onKeyDown = (e: React.KeyboardEvent) => {
        if (!open) {
            if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
                e.preventDefault()
                openList()
            }
            return
        }
        if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
        else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)) }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
        else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
        else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1) }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active) }
        else if (e.key === 'Tab') setOpen(false)
    }

    return (
        <div ref={rootRef} className={cn('relative', className)}>
            <span id={`${id}-label`} className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">
                {label}
            </span>
            <button
                type="button"
                disabled={disabled}
                role="combobox"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={`${id}-list`}
                aria-labelledby={`${id}-label`}
                aria-activedescendant={open ? `${id}-opt-${active}` : undefined}
                onClick={() => (open ? setOpen(false) : openList())}
                onKeyDown={onKeyDown}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-base)] px-3.5 text-left text-sm text-[var(--text-main)] transition-colors hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-[var(--border-hairline)]"
            >
                <span className="truncate">{selected?.label}</span>
                <ChevronDown className={cn('h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform', open && 'rotate-180')} aria-hidden="true" />
            </button>
            {open && (
                <ul
                    id={`${id}-list`}
                    role="listbox"
                    aria-labelledby={`${id}-label`}
                    className="pop-in absolute z-40 mt-2 max-h-64 w-full min-w-[12rem] overflow-auto rounded-[var(--radius-lg)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-1.5 shadow-2xl"
                >
                    {options.map((o, i) => (
                        <li
                            key={o.value}
                            id={`${id}-opt-${i}`}
                            role="option"
                            aria-selected={o.value === value}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => choose(i)}
                            className={cn(
                                'flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-sm)] px-3 text-sm text-[var(--text-main)]',
                                i === active && 'bg-[var(--bg-surface)]',
                                o.value === value && 'font-semibold text-[var(--accent)]',
                            )}
                        >
                            <span className="truncate">{o.label}</span>
                            {o.value === value && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}