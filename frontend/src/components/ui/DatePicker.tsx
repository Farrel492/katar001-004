import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`

function parseIso(v: string): { y: number; m: number; d: number } | null {
    const r = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(v)
    if (!r) return null
    return { y: +r[1], m: +r[2] - 1, d: r[3] ? +r[3] : 1 }
}

type Mode = 'date' | 'month'

interface PickerProps {
    label: string
    /** 'YYYY-MM-DD' (date) atau 'YYYY-MM' (month); kosong = belum dipilih */
    value: string
    onChange: (value: string) => void
    mode?: Mode
    minYear?: number
    maxYear?: number
    placeholder?: string
    errorMessage?: string
    className?: string
}

function format(value: string, mode: Mode) {
    const p = parseIso(value)
    if (!p) return ''
    return mode === 'month' ? `${MONTHS[p.m]} ${p.y}` : `${p.d} ${MONTHS[p.m]} ${p.y}`
}

function useIsMobile() {
    const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches)
    useEffect(() => {
        const mq = window.matchMedia('(max-width: 639px)')
        const h = () => setMobile(mq.matches)
        mq.addEventListener('change', h)
        return () => mq.removeEventListener('change', h)
    }, [])
    return mobile
}

export function DatePicker({ label, value, onChange, mode = 'date', minYear = 2020, maxYear = new Date().getFullYear() + 10, placeholder, errorMessage, className }: PickerProps) {
    const id = useId()
    const mobile = useIsMobile()
    const btnRef = useRef<HTMLButtonElement | null>(null)
    const panelRef = useRef<HTMLDivElement | null>(null)
    const [open, setOpen] = useState(false)
    const parsed = parseIso(value)
    const today = new Date()
    const [vy, setVy] = useState(parsed?.y ?? today.getFullYear())
    const [vm, setVm] = useState(parsed?.m ?? today.getMonth())
    const [yearView, setYearView] = useState(false)
    const [pos, setPos] = useState({ top: 0, left: 0 })

    const openPanel = () => {
        const p = parseIso(value)
        setVy(p?.y ?? today.getFullYear())
        setVm(p?.m ?? today.getMonth())
        setYearView(false)
        if (!mobile && btnRef.current) {
            const r = btnRef.current.getBoundingClientRect()
            const w = 320
            const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8))
            const below = r.bottom + 8
            const top = below + 380 > window.innerHeight ? Math.max(8, r.top - 388) : below
            setPos({ top, left })
        }
        setOpen(true)
    }
    const close = () => {
        setOpen(false)
        btnRef.current?.focus()
    }

    useEffect(() => {
        if (!open) return
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }
        const onDown = (e: MouseEvent) => {
            if (!mobile && !panelRef.current?.contains(e.target as Node) && !btnRef.current?.contains(e.target as Node)) setOpen(false)
        }
        window.addEventListener('keydown', onKey, true)
        document.addEventListener('mousedown', onDown)
        const t = window.setTimeout(() => panelRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus(), 30)
        return () => {
            window.removeEventListener('keydown', onKey, true)
            document.removeEventListener('mousedown', onDown)
            window.clearTimeout(t)
        }
    }, [open, mobile])

    const cells = useMemo(() => {
        const first = (new Date(vy, vm, 1).getDay() + 6) % 7
        const len = new Date(vy, vm + 1, 0).getDate()
        return [...Array(first).fill(null), ...Array.from({ length: len }, (_, i) => i + 1)] as (number | null)[]
    }, [vy, vm])

    const years = useMemo(() => Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i), [minYear, maxYear])

    const shift = (delta: number) => {
        const d = new Date(vy, vm + delta, 1)
        if (d.getFullYear() < minYear || d.getFullYear() > maxYear) return
        setVy(d.getFullYear())
        setVm(d.getMonth())
    }

    const pick = (v: string) => {
        onChange(v)
        close()
    }

    const nav = 'inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-main)] hover:bg-[var(--bg-surface)] disabled:opacity-30'
    const cell = 'flex h-11 w-full items-center justify-center rounded-[var(--radius-sm)] text-sm tabular-nums transition-colors'

    const panel = (
        <div
            ref={panelRef}
            role="dialog"
            aria-modal={mobile}
            aria-label={`Pilih ${mode === 'month' ? 'bulan' : 'tanggal'}`}
            style={mobile ? undefined : { position: 'fixed', top: pos.top, left: pos.left, width: 320 }}
            className={cn(
                'z-[70] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 shadow-2xl',
                mobile ? 'sheet-in fixed inset-x-0 bottom-0 rounded-t-[20px] pb-6' : 'pop-in rounded-[var(--radius-lg)]',
            )}
        >
            {mobile && <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[var(--border-strong)]" aria-hidden="true" />}
            <div className="mb-2 flex items-center justify-between gap-1">
                {mode === 'date' && !yearView ? (
                    <button type="button" className={nav} onClick={() => shift(-1)} aria-label="Bulan sebelumnya"><ChevronLeft className="h-5 w-5" /></button>
                ) : (
                    <button type="button" className={nav} onClick={() => setVy((y) => Math.max(minYear, y - 1))} disabled={vy <= minYear || yearView} aria-label="Tahun sebelumnya"><ChevronLeft className="h-5 w-5" /></button>
                )}
                <button
                    type="button"
                    data-autofocus
                    onClick={() => setYearView((v) => !v)}
                    aria-expanded={yearView}
                    aria-label="Ganti tahun"
                    className="min-h-[44px] flex-1 rounded-[var(--radius-sm)] px-2 text-sm font-bold text-[var(--text-main)] hover:bg-[var(--bg-surface)]"
                >
                    {mode === 'date' ? `${MONTHS[vm]} ${vy}` : vy}
                    <ChevronDown className={cn('ml-1 inline h-4 w-4 text-[var(--accent)] transition-transform', yearView && 'rotate-180')} aria-hidden="true" />
                </button>
                {mode === 'date' && !yearView ? (
                    <button type="button" className={nav} onClick={() => shift(1)} aria-label="Bulan berikutnya"><ChevronRight className="h-5 w-5" /></button>
                ) : (
                    <button type="button" className={nav} onClick={() => setVy((y) => Math.min(maxYear, y + 1))} disabled={vy >= maxYear || yearView} aria-label="Tahun berikutnya"><ChevronRight className="h-5 w-5" /></button>
                )}
            </div>

            {yearView ? (
                <div className="grid max-h-64 grid-cols-3 gap-1.5 overflow-auto p-0.5">
                    {years.map((y) => (
                        <button
                            key={y}
                            type="button"
                            onClick={() => { setVy(y); setYearView(false) }}
                            className={cn(cell, y === vy ? 'bg-[var(--primary)] font-bold text-[var(--primary-text)]' : 'text-[var(--text-main)] hover:bg-[var(--bg-surface)]')}
                        >
                            {y}
                        </button>
                    ))}
                </div>
            ) : mode === 'month' ? (
                <div className="grid grid-cols-3 gap-1.5">
                    {MONTHS.map((m, i) => {
                        const sel = parsed?.y === vy && parsed.m === i
                        return (
                            <button key={m} type="button" aria-pressed={sel} onClick={() => pick(`${vy}-${pad(i + 1)}`)}
                                className={cn(cell, 'px-1', sel ? 'bg-[var(--primary)] font-bold text-[var(--primary-text)]' : 'text-[var(--text-main)] hover:bg-[var(--bg-surface)]')}>
                                {m.slice(0, 3)}
                            </button>
                        )
                    })}
                </div>
            ) : (
                <>
                    <div className="mb-1 grid grid-cols-7 text-center text-xs font-semibold text-[var(--text-muted)]" aria-hidden="true">
                        {DAYS.map((d) => <span key={d} className="py-1">{d}</span>)}
                    </div>
                    <div className="grid grid-cols-7 gap-y-1">
                        {cells.map((d, i) => {
                            if (d === null) return <span key={`e${i}`} />
                            const v = iso(vy, vm, d)
                            const sel = value === v
                            const isToday = v === iso(today.getFullYear(), today.getMonth(), today.getDate())
                            return (
                                <button key={v} type="button" aria-pressed={sel} aria-label={`${d} ${MONTHS[vm]} ${vy}`} onClick={() => pick(v)}
                                    className={cn(cell, sel ? 'bg-[var(--primary)] font-bold text-[var(--primary-text)]' : 'text-[var(--text-main)] hover:bg-[var(--bg-surface)]', !sel && isToday && 'border border-[var(--accent)]')}>
                                    {d}
                                </button>
                            )
                        })}
                    </div>
                </>
            )}

            <div className="mt-2 flex justify-between border-t border-[var(--border-hairline)] pt-2">
                <button type="button" onClick={() => pick(mode === 'month' ? `${today.getFullYear()}-${pad(today.getMonth() + 1)}` : iso(today.getFullYear(), today.getMonth(), today.getDate()))}
                    className="min-h-[44px] rounded-[var(--radius-sm)] px-3 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--bg-surface)]">
                    {mode === 'month' ? 'Bulan ini' : 'Hari ini'}
                </button>
                <button type="button" onClick={close} className="min-h-[44px] rounded-[var(--radius-sm)] px-3 text-sm font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-surface)]">Tutup</button>
            </div>
        </div>
    )

    return (
        <div className={className}>
            <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]">{label}</label>
            <button
                id={id}
                ref={btnRef}
                type="button"
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-invalid={!!errorMessage}
                onClick={() => (open ? setOpen(false) : openPanel())}
                className={cn(
                    'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border bg-[var(--bg-base)] px-3.5 text-left text-sm transition-colors hover:border-[var(--accent)]',
                    errorMessage ? 'border-[var(--danger)]' : 'border-[var(--border-hairline)]',
                    value ? 'text-[var(--text-main)]' : 'text-[var(--text-faint)]',
                )}
            >
                <span className="truncate">{format(value, mode) || placeholder || (mode === 'month' ? 'Pilih bulan' : 'Pilih tanggal')}</span>
                <CalendarDays className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            </button>
            {errorMessage && <p className="mt-1.5 text-xs text-[var(--danger-text)]" role="alert">{errorMessage}</p>}
            {open && createPortal(
                <>
                    {mobile && <div className="fixed inset-0 z-[60] bg-black/60" onClick={close} aria-hidden="true" />}
                    {panel}
                </>,
                document.body,
            )}
        </div>
    )
}