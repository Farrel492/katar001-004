import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const YEARS_PER_PAGE = 12

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`

/**
 * date      : 'YYYY-MM-DD'
 * month     : 'YYYY-MM'
 * year      : 'YYYY'
 * monthOnly : 'MM' (bulan saja, tanpa tahun; untuk filter bulan)
 */
type Mode = 'date' | 'month' | 'year' | 'monthOnly'
type View = 'day' | 'month' | 'year'

function parseValue(v: string, mode: Mode): { y: number; m: number; d: number } | null {
    if (mode === 'year') {
        const r = /^(\d{4})$/.exec(v)
        return r ? { y: +r[1], m: 0, d: 1 } : null
    }
    if (mode === 'monthOnly') {
        const r = /^(\d{1,2})$/.exec(v)
        if (!r || +r[1] < 1 || +r[1] > 12) return null
        return { y: 0, m: +r[1] - 1, d: 1 }
    }
    const r = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(v)
    if (!r) return null
    return { y: +r[1], m: +r[2] - 1, d: r[3] ? +r[3] : 1 }
}

interface PickerProps {
    label: string
    value: string
    onChange: (value: string) => void
    mode?: Mode
    /** Batas tahun terawal yang bisa dipilih (default 2000). */
    minYear?: number
    /** Batas tahun terakhir yang bisa dipilih (default tahun ini + 5). */
    maxYear?: number
    /** Batas tanggal 'YYYY-MM-DD' (opsional); tanggal di luar batas tidak bisa dipilih. */
    minDate?: string
    maxDate?: string
    /** Tampilkan tombol "Hapus" untuk mengosongkan pilihan (cocok untuk filter). */
    clearable?: boolean
    disabled?: boolean
    placeholder?: string
    errorMessage?: string
    className?: string
}

function format(value: string, mode: Mode) {
    const p = parseValue(value, mode)
    if (!p) return ''
    if (mode === 'year') return String(p.y)
    if (mode === 'monthOnly') return MONTHS[p.m]
    return mode === 'month' ? `${MONTHS[p.m]} ${p.y}` : `${p.d} ${MONTHS[p.m]} ${p.y}`
}

const PLACEHOLDER: Record<Mode, string> = {
    date: 'Pilih tanggal',
    month: 'Pilih bulan',
    year: 'Pilih tahun',
    monthOnly: 'Pilih bulan',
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

export function DatePicker({
    label,
    value,
    onChange,
    mode = 'date',
    minYear = 2000,
    maxYear = new Date().getFullYear() + 5,
    minDate,
    maxDate,
    clearable = false,
    disabled = false,
    placeholder,
    errorMessage,
    className,
}: PickerProps) {
    const id = useId()
    const mobile = useIsMobile()
    const btnRef = useRef<HTMLButtonElement | null>(null)
    const panelRef = useRef<HTMLDivElement | null>(null)
    const rootView: View = mode === 'date' ? 'day' : mode === 'year' ? 'year' : 'month'
    const [open, setOpen] = useState(false)
    const parsed = parseValue(value, mode)
    const today = new Date()
    const [vy, setVy] = useState(today.getFullYear())
    const [vm, setVm] = useState(today.getMonth())
    const [view, setView] = useState<View>(rootView)
    const [pageStart, setPageStart] = useState(minYear)
    const [pos, setPos] = useState({ top: 0, left: 0 })

    const minBound = minDate ?? `${minYear}-01-01`
    const maxBound = maxDate ?? `${maxYear}-12-31`
    const minY = +minBound.slice(0, 4)
    const maxY = +maxBound.slice(0, 4)
    const yearDisabled = (y: number) => y < minY || y > maxY
    const monthDisabled = (y: number, m: number) => {
        const ym = `${y}-${pad(m + 1)}`
        return ym < minBound.slice(0, 7) || ym > maxBound.slice(0, 7)
    }
    const dayDisabled = (v: string) => v < minBound || v > maxBound

    const pageStartFor = (y: number) => {
        const clamped = Math.min(Math.max(y, minYear), Math.max(minYear, maxYear))
        return minYear + Math.floor((clamped - minYear) / YEARS_PER_PAGE) * YEARS_PER_PAGE
    }

    const openPanel = () => {
        const p = parseValue(value, mode)
        const startY = Math.min(Math.max(p && p.y ? p.y : today.getFullYear(), minY), maxY)
        setVy(startY)
        setVm(p?.m ?? today.getMonth())
        setView(rootView)
        setPageStart(pageStartFor(startY))
        if (!mobile && btnRef.current) {
            const r = btnRef.current.getBoundingClientRect()
            const w = 320
            const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8))
            const below = r.bottom + 8
            const top = below + 400 > window.innerHeight ? Math.max(8, r.top - 408) : below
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

    const pageYears = useMemo(() => Array.from({ length: YEARS_PER_PAGE }, (_, i) => pageStart + i), [pageStart])

    const shiftMonth = (delta: number) => {
        const d = new Date(vy, vm + delta, 1)
        if (monthDisabled(d.getFullYear(), d.getMonth())) return
        setVy(d.getFullYear())
        setVm(d.getMonth())
    }
    const shiftYear = (delta: number) => {
        const ny = vy + delta
        if (yearDisabled(ny)) return
        setVy(ny)
    }
    const shiftPage = (delta: number) => {
        const next = pageStart + delta * YEARS_PER_PAGE
        if (next + YEARS_PER_PAGE - 1 < minY || next > maxY) return
        setPageStart(next)
    }

    const pick = (v: string) => {
        onChange(v)
        close()
    }

    const chooseYear = (y: number) => {
        if (yearDisabled(y)) return
        if (mode === 'year') return pick(String(y))
        setVy(y)
        setView('month')
    }
    const chooseMonth = (i: number) => {
        if (mode === 'monthOnly') return pick(pad(i + 1))
        if (monthDisabled(vy, i)) return
        if (mode === 'month') return pick(`${vy}-${pad(i + 1)}`)
        setVm(i)
        setView('day')
    }

    const todayIso = iso(today.getFullYear(), today.getMonth(), today.getDate())
    const todayValue =
        mode === 'year' ? String(today.getFullYear())
        : mode === 'month' ? `${today.getFullYear()}-${pad(today.getMonth() + 1)}`
        : mode === 'date' ? todayIso
        : ''
    const todayLabel = mode === 'year' ? 'Tahun ini' : mode === 'month' ? 'Bulan ini' : 'Hari ini'
    const todayOk =
        mode === 'year' ? !yearDisabled(today.getFullYear())
        : mode === 'month' ? !monthDisabled(today.getFullYear(), today.getMonth())
        : !dayDisabled(todayIso)

    const nav = 'inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-main)] hover:bg-[var(--bg-surface)] disabled:opacity-30 disabled:hover:bg-transparent'
    const cell = 'flex h-11 w-full items-center justify-center rounded-[var(--radius-sm)] text-sm tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-30'
    const selCls = 'bg-[var(--primary)] font-bold text-[var(--primary-text)]'
    const idleCls = 'text-[var(--text-main)] hover:bg-[var(--bg-surface)]'

    const panelLabel = mode === 'date' ? 'tanggal' : mode === 'year' ? 'tahun' : 'bulan'

    // Header: tombol sebelumnya / judul / berikutnya
    let header: React.ReactNode
    if (view === 'day') {
        header = (
            <>
                <button type="button" data-autofocus className={nav} onClick={() => shiftMonth(-1)} aria-label="Bulan sebelumnya"><ChevronLeft className="h-5 w-5" /></button>
                <button type="button" onClick={() => setView('month')} aria-label="Pilih bulan atau tahun"
                    className="min-h-[44px] flex-1 rounded-[var(--radius-sm)] px-2 text-sm font-bold text-[var(--text-main)] hover:bg-[var(--bg-surface)]">
                    {MONTHS[vm]} {vy}
                    <ChevronDown className="ml-1 inline h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                </button>
                <button type="button" className={nav} onClick={() => shiftMonth(1)} aria-label="Bulan berikutnya"><ChevronRight className="h-5 w-5" /></button>
            </>
        )
    } else if (view === 'month' && mode === 'monthOnly') {
        header = <p data-autofocus tabIndex={-1} className="flex-1 py-2.5 text-center text-sm font-bold text-[var(--text-main)]">Pilih bulan</p>
    } else if (view === 'month') {
        header = (
            <>
                <button type="button" data-autofocus className={nav} onClick={() => shiftYear(-1)} disabled={yearDisabled(vy - 1)} aria-label="Tahun sebelumnya"><ChevronLeft className="h-5 w-5" /></button>
                <button type="button" onClick={() => { setPageStart(pageStartFor(vy)); setView('year') }} aria-label="Pilih tahun"
                    className="min-h-[44px] flex-1 rounded-[var(--radius-sm)] px-2 text-sm font-bold text-[var(--text-main)] hover:bg-[var(--bg-surface)]">
                    {vy}
                    <ChevronDown className="ml-1 inline h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                </button>
                <button type="button" className={nav} onClick={() => shiftYear(1)} disabled={yearDisabled(vy + 1)} aria-label="Tahun berikutnya"><ChevronRight className="h-5 w-5" /></button>
            </>
        )
    } else {
        header = (
            <>
                <button type="button" data-autofocus className={nav} onClick={() => shiftPage(-1)} disabled={pageStart <= minYear} aria-label="12 tahun sebelumnya"><ChevronLeft className="h-5 w-5" /></button>
                <p className="flex-1 py-2.5 text-center text-sm font-bold tabular-nums text-[var(--text-main)]">
                    {pageStart} – {pageStart + YEARS_PER_PAGE - 1}
                </p>
                <button type="button" className={nav} onClick={() => shiftPage(1)} disabled={pageStart + YEARS_PER_PAGE > maxYear} aria-label="12 tahun berikutnya"><ChevronRight className="h-5 w-5" /></button>
            </>
        )
    }

    const panel = (
        <div
            ref={panelRef}
            role="dialog"
            aria-modal={mobile}
            aria-label={`Pilih ${panelLabel}`}
            style={mobile ? undefined : { position: 'fixed', top: pos.top, left: pos.left, width: 320 }}
            className={cn(
                'z-[70] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3 shadow-2xl',
                mobile ? 'sheet-in fixed inset-x-0 bottom-0 rounded-t-[20px] pb-6' : 'pop-in rounded-[var(--radius-lg)]',
            )}
        >
            {mobile && <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[var(--border-strong)]" aria-hidden="true" />}
            <div className="mb-2 flex items-center justify-between gap-1">{header}</div>

            {view === 'year' ? (
                <div className="grid grid-cols-3 gap-1.5">
                    {pageYears.map((y) => {
                        const sel = mode === 'year' ? parsed?.y === y : y === vy
                        return (
                            <button key={y} type="button" disabled={yearDisabled(y)} aria-pressed={sel} onClick={() => chooseYear(y)}
                                className={cn(cell, sel ? selCls : idleCls, !sel && y === today.getFullYear() && 'border border-[var(--accent)]')}>
                                {y}
                            </button>
                        )
                    })}
                </div>
            ) : view === 'month' ? (
                <div className="grid grid-cols-3 gap-1.5">
                    {MONTHS.map((m, i) => {
                        const sel =
                            mode === 'monthOnly' ? parsed?.m === i
                            : mode === 'month' ? parsed?.y === vy && parsed.m === i
                            : parsed?.y === vy && parsed.m === i
                        const dis = mode === 'monthOnly' ? false : monthDisabled(vy, i)
                        return (
                            <button key={m} type="button" disabled={dis} aria-pressed={sel} onClick={() => chooseMonth(i)}
                                className={cn(cell, 'px-1', sel ? selCls : idleCls)}>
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
                            return (
                                <button key={v} type="button" disabled={dayDisabled(v)} aria-pressed={sel} aria-label={`${d} ${MONTHS[vm]} ${vy}`} onClick={() => pick(v)}
                                    className={cn(cell, sel ? selCls : idleCls, !sel && v === todayIso && 'border border-[var(--accent)]')}>
                                    {d}
                                </button>
                            )
                        })}
                    </div>
                </>
            )}

            <div className="mt-2 flex items-center justify-between border-t border-[var(--border-hairline)] pt-2">
                {mode !== 'monthOnly' ? (
                    <button type="button" disabled={!todayOk} onClick={() => pick(todayValue)}
                        className="min-h-[44px] rounded-[var(--radius-sm)] px-3 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--bg-surface)] disabled:opacity-40">
                        {todayLabel}
                    </button>
                ) : <span />}
                <div className="flex items-center">
                    {clearable && value && (
                        <button type="button" onClick={() => pick('')}
                            className="min-h-[44px] rounded-[var(--radius-sm)] px-3 text-sm font-semibold text-[var(--danger-text)] hover:bg-[var(--bg-surface)]">
                            Hapus
                        </button>
                    )}
                    <button type="button" onClick={close} className="min-h-[44px] rounded-[var(--radius-sm)] px-3 text-sm font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-surface)]">Tutup</button>
                </div>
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
                disabled={disabled}
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-invalid={!!errorMessage}
                onClick={() => (open ? setOpen(false) : openPanel())}
                className={cn(
                    'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border bg-[var(--bg-base)] px-3.5 text-left text-sm transition-colors hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-[var(--border-hairline)]',
                    errorMessage ? 'border-[var(--danger)]' : 'border-[var(--border-hairline)]',
                    value ? 'text-[var(--text-main)]' : 'text-[var(--text-faint)]',
                )}
            >
                <span className="truncate">{format(value, mode) || placeholder || PLACEHOLDER[mode]}</span>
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
