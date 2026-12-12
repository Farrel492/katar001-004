import { useState, useEffect, useCallback } from 'react'
import {
    Wallet,
    ArrowUpRight,
    ArrowDownRight,
    RotateCcw,
    Table as TableIcon,
    BarChart3,
    Lock,
    EyeOff,
} from 'lucide-react'
import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
    Input,
    Spinner,
    EmptyState,
    ErrorState,
    Listbox,
    FilterChips,
    Reveal,
} from '@/components/ui'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
    getPublicFinanceStatus,
    unlockPublicFinance,
    lockPublicFinance,
    getPublicFinanceSummary,
    getPublicFinanceTransactions,
    getPublicFinanceCategories,
    type FinancePublicStatusData,
    type FinanceSummaryData,
    type PublicFinanceTransactionData,
    type FinanceCategoryData,
    ApiError,
} from '@/lib/api'
import { formatRupiah, formatDate } from '@/lib/format'

const MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
]

const MONTH_FULL_NAMES = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

function getCurrentJakartaMonthYear(): { month: string; year: string; yearNum: number } {
    const now = new Date()
    const parts = new Intl.DateTimeFormat('en-US', {
        month: 'numeric',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
    }).formatToParts(now)
    const monthNum = Number(parts.find((p) => p.type === 'month')?.value || now.getMonth() + 1)
    const yearNum = Number(parts.find((p) => p.type === 'year')?.value || now.getFullYear())
    return {
        month: String(monthNum).padStart(2, '0'),
        year: String(yearNum),
        yearNum,
    }
}

export default function FinancePage() {
    useDocumentTitle('Transparansi Keuangan')

    const initialPeriod = getCurrentJakartaMonthYear()

    // Mode & Status Akses Publik
    const [accessStatus, setAccessStatus] = useState<FinancePublicStatusData | null>(null)
    const [statusLoading, setStatusLoading] = useState(true)
    const [statusError, setStatusError] = useState<string | null>(null)
    const [codeInput, setCodeInput] = useState('')
    const [unlockSubmitting, setUnlockSubmitting] = useState(false)
    const [unlockError, setUnlockError] = useState<string | null>(null)
    const [lockSubmitting, setLockSubmitting] = useState(false)

    const [selectedYear, setSelectedYear] = useState<number>(initialPeriod.yearNum)
    const [summary, setSummary] = useState<FinanceSummaryData | null>(null)
    const [summaryLoading, setSummaryLoading] = useState(true)

    const availableYears =
        summary?.available_years && summary.available_years.length > 0
            ? summary.available_years
            : [initialPeriod.yearNum]

    // Transaksi List State
    const [transactions, setTransactions] = useState<PublicFinanceTransactionData[]>([])
    const [categories, setCategories] = useState<FinanceCategoryData[]>([])
    const [txLoading, setTxLoading] = useState(true)
    const [currentPage, setCurrentPage] = useState(1)
    const [lastPage, setLastPage] = useState(1)
    const [totalItems, setTotalItems] = useState(0)

    // Filter (nilai awal: bulan & tahun berjalan)
    const [filterMonthPart, setFilterMonthPart] = useState<string>(initialPeriod.month)
    const [filterYearPart, setFilterYearPart] = useState<string>(initialPeriod.year)
    const [filterType, setFilterType] = useState('')
    const [filterCategory, setFilterCategory] = useState('')

    const filterMonth = filterYearPart
        ? filterMonthPart
            ? `${filterYearPart}-${filterMonthPart}`
            : filterYearPart
        : ''

    // Toggle Tampilan Tabel vs Grafik
    const [showAccessibleTable, setShowAccessibleTable] = useState(false)

    const canViewFinance = Boolean(
        accessStatus && (accessStatus.mode === 'open' || accessStatus.unlocked),
    )

    const clearFinanceData = useCallback(() => {
        setSummary(null)
        setTransactions([])
        setCategories([])
        setTotalItems(0)
        setLastPage(1)
        setCurrentPage(1)
    }, [])

    const loadAccessStatus = useCallback(async () => {
        try {
            setStatusLoading(true)
            setStatusError(null)
            const st = await getPublicFinanceStatus()
            setAccessStatus(st)
            if (st.mode !== 'open' && !st.unlocked) {
                clearFinanceData()
            }
        } catch {
            setStatusError('Gagal memeriksa status akses keuangan.')
        } finally {
            setStatusLoading(false)
        }
    }, [clearFinanceData])

    useEffect(() => {
        void loadAccessStatus()
    }, [loadAccessStatus])

    // Load Summary
    const loadSummary = useCallback(async (year: number) => {
        if (!canViewFinance) return
        try {
            setSummaryLoading(true)
            const data = await getPublicFinanceSummary(year)
            setSummary(data)
        } catch (err: unknown) {
            if (err instanceof ApiError && err.status === 403) {
                clearFinanceData()
                void loadAccessStatus()
            }
        } finally {
            setSummaryLoading(false)
        }
    }, [canViewFinance, clearFinanceData, loadAccessStatus])

    // Load Transactions
    const loadTransactions = useCallback(async (page: number) => {
        if (!canViewFinance) return
        try {
            setTxLoading(true)
            const [txRes, catRes] = await Promise.all([
                getPublicFinanceTransactions({
                    month: filterMonth || undefined,
                    type: filterType || undefined,
                    category_id: filterCategory ? Number(filterCategory) : undefined,
                    page,
                }),
                categories.length === 0 ? getPublicFinanceCategories().catch(() => []) : Promise.resolve(categories),
            ])

            setTransactions(txRes.data)
            setCurrentPage(txRes.current_page)
            setLastPage(txRes.last_page)
            setTotalItems(txRes.total)
            if (catRes.length > 0) setCategories(catRes)
        } catch (err: unknown) {
            if (err instanceof ApiError && err.status === 403) {
                clearFinanceData()
                void loadAccessStatus()
            }
        } finally {
            setTxLoading(false)
        }
    }, [canViewFinance, filterMonth, filterType, filterCategory, categories, clearFinanceData, loadAccessStatus])

    useEffect(() => {
        if (canViewFinance) {
            void loadSummary(selectedYear)
        }
    }, [canViewFinance, loadSummary, selectedYear])

    useEffect(() => {
        if (canViewFinance) {
            void loadTransactions(currentPage)
        }
    }, [canViewFinance, loadTransactions, currentPage])

    const handleUnlockSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const trimmed = codeInput.trim()
        if (!trimmed) {
            setUnlockError('Kode akses wajib diisi.')
            return
        }

        try {
            setUnlockSubmitting(true)
            setUnlockError(null)
            const res = await unlockPublicFinance(trimmed)
            setCodeInput('')
            setAccessStatus({ mode: res.mode, unlocked: res.unlocked })
        } catch (err: unknown) {
            if (err instanceof ApiError) {
                setUnlockError(err.message)
            } else {
                setUnlockError('Gagal membuka akses keuangan. Silakan coba lagi.')
            }
        } finally {
            setUnlockSubmitting(false)
        }
    }

    const handleLockDevice = async () => {
        try {
            setLockSubmitting(true)
            await lockPublicFinance()
        } catch {
            // Tetap kunci state lokal bila cookie sudah tidak berlaku
        } finally {
            clearFinanceData()
            setCodeInput('')
            setUnlockError(null)
            setAccessStatus({ mode: 'code', unlocked: false })
            setLockSubmitting(false)
        }
    }

    // Hitung Nilai Maksimum untuk Grafik SVG
    const monthlyData = summary?.monthly || []
    const maxMonthlyVal = Math.max(
        ...monthlyData.map((m) => Math.max(m.income, m.expense)),
        100000,
    )

    return (
        <div className="py-8 sm:py-12 space-y-12 max-w-6xl mx-auto px-4 sm:px-6">
            {/* Header Halaman */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-2 max-w-[70ch]">
                    <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text-main)] tracking-tight">
                        Transparansi Keuangan Warga
                    </h1>
                    <p className="text-base sm:text-[17px] text-[var(--text-muted)] leading-relaxed">
                        Laporan kas resmi RT 001 RW 004 yang telah diterbitkan.{' '}
                        {canViewFinance && (
                            <span className="text-[var(--accent)] font-medium">
                                {summary?.last_published_at
                                    ? `Data per ${formatDate(summary.last_published_at)}.`
                                    : 'Belum ada transaksi terbit.'}
                            </span>
                        )}
                    </p>
                </div>

                {accessStatus?.mode === 'code' && accessStatus.unlocked && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleLockDevice()}
                        disabled={lockSubmitting}
                        className="min-h-[44px] text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] self-start sm:self-auto shrink-0"
                    >
                        <Lock className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                        {lockSubmitting ? 'Mengunci...' : 'Kunci kembali di perangkat ini'}
                    </Button>
                )}
            </div>

            {statusLoading ? (
                <div className="p-16 flex flex-col items-center justify-center gap-3">
                    <Spinner />
                    <p className="text-sm text-[var(--text-muted)]">Memeriksa akses laporan keuangan...</p>
                </div>
            ) : statusError ? (
                <ErrorState message={statusError} onRetry={() => void loadAccessStatus()} />
            ) : accessStatus?.mode === 'hidden' ? (
                <Card className="bg-[var(--bg-surface)] border-[var(--border-hairline)] max-w-2xl">
                    <CardContent className="p-6 sm:p-8 flex items-start gap-4">
                        <div className="w-11 h-11 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--text-muted)] shrink-0">
                            <EyeOff className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="space-y-1.5">
                            <h2 className="text-lg font-bold text-[var(--text-main)]">
                                Laporan Keuangan Ditutup Sementara
                            </h2>
                            <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
                                Laporan keuangan tidak ditampilkan untuk umum. Hubungi pengurus untuk informasi.
                            </p>
                        </div>
                    </CardContent>
                </Card>
            ) : accessStatus?.mode === 'code' && !accessStatus.unlocked ? (
                <Card className="bg-[var(--bg-surface)] border-[var(--border-hairline)] max-w-xl">
                    <CardHeader className="p-6 pb-3">
                        <CardTitle className="text-lg flex items-center gap-2.5">
                            <Lock className="w-5 h-5 text-[var(--accent)]" aria-hidden="true" />
                            Laporan Keuangan Memerlukan Kode Warga
                        </CardTitle>
                        <CardDescription className="text-sm text-[var(--text-muted)] leading-relaxed">
                            Masukkan kode akses dari pengurus untuk melihat ringkasan saldo dan daftar transaksi kas RT 001 RW 004.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="p-6 pt-2">
                        <form onSubmit={handleUnlockSubmit} className="space-y-4">
                            {unlockError && (
                                <div
                                    role="alert"
                                    className="p-3 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-border)] text-xs text-[var(--danger-text)]"
                                >
                                    {unlockError}
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="finance-access-code"
                                    className="block text-sm font-medium text-[var(--text-main)] mb-1.5"
                                >
                                    Kode Akses Warga
                                </label>
                                <Input
                                    id="finance-access-code"
                                    type="text"
                                    value={codeInput}
                                    onChange={(e) => {
                                        setCodeInput(e.target.value.toUpperCase())
                                        if (unlockError) setUnlockError(null)
                                    }}
                                    placeholder="Contoh: A7K9M2P4"
                                    maxLength={32}
                                    autoComplete="off"
                                    className="font-mono tracking-widest uppercase min-h-[44px]"
                                    required
                                />
                            </div>

                            <Button
                                type="submit"
                                variant="primary"
                                disabled={unlockSubmitting}
                                className="min-h-[44px]"
                            >
                                {unlockSubmitting ? 'Memeriksa Kode...' : 'Buka Laporan Keuangan'}
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            ) : (
                <>
                    {/* Bagian 1: Kartu Ringkasan Keuangan (sinkron dengan admin) */}
                    <Reveal>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {/* Saldo Awal */}
                            <Card className="bg-[var(--bg-surface)] border-[var(--border-hairline)]">
                                <CardContent className="p-4 sm:p-5">
                                    <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider block">
                                        Saldo Awal Kas
                                    </span>
                                    <span className="text-xl sm:text-2xl font-extrabold text-[var(--text-main)] tabular-nums mt-1 block">
                                        {summaryLoading ? (
                                            <span className="inline-block h-7 w-36 bg-[var(--bg-elevated)] rounded animate-pulse" />
                                        ) : (
                                            formatRupiah(summary?.opening_balance ?? 0)
                                        )}
                                    </span>
                                    <span className="text-sm text-[var(--text-muted)] block mt-2 leading-relaxed">
                                        Uang kas pada awal pencatatan di situs ini ({summary?.opening_date ? formatDate(summary.opening_date) : '-'}).
                                    </span>
                                </CardContent>
                            </Card>

                            {/* Total Pemasukan (semua waktu, published) */}
                            <Card className="bg-[var(--bg-surface)] border-[var(--border-hairline)]">
                                <CardContent className="p-4 sm:p-5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                                            Total Pemasukan (Terbit)
                                        </span>
                                        <ArrowUpRight className="w-4 h-4 text-[var(--success)]" />
                                    </div>
                                    <span className="text-xl sm:text-2xl font-extrabold text-[var(--success)] tabular-nums mt-1 block">
                                        {summaryLoading ? '...' : formatRupiah(summary?.total_income ?? 0)}
                                    </span>
                                    <span className="text-sm text-[var(--text-muted)] block mt-2 leading-relaxed">
                                        Akumulasi seluruh pemasukan terbit
                                    </span>
                                </CardContent>
                            </Card>

                            {/* Total Pengeluaran (semua waktu, published) */}
                            <Card className="bg-[var(--bg-surface)] border-[var(--border-hairline)]">
                                <CardContent className="p-4 sm:p-5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                                            Total Pengeluaran (Terbit)
                                        </span>
                                        <ArrowDownRight className="w-4 h-4 text-[var(--danger)]" />
                                    </div>
                                    <span className="text-xl sm:text-2xl font-extrabold text-[var(--danger)] tabular-nums mt-1 block">
                                        {summaryLoading ? '...' : formatRupiah(summary?.total_expense ?? 0)}
                                    </span>
                                    <span className="text-sm text-[var(--text-muted)] block mt-2 leading-relaxed">
                                        Akumulasi seluruh pengeluaran terbit
                                    </span>
                                </CardContent>
                            </Card>

                            {/* Saldo Saat Ini */}
                            <Card className="bg-[var(--bg-surface)] border-[var(--primary)]/50 shadow-md">
                                <CardContent className="p-4 sm:p-5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider">
                                            Saldo Saat Ini
                                        </span>
                                        <Wallet className="w-4 h-4 text-[var(--primary)]" />
                                    </div>
                                    <span className="text-xl sm:text-2xl font-black text-[var(--primary)] tabular-nums mt-1 block">
                                        {summaryLoading ? '...' : formatRupiah(summary?.balance ?? 0)}
                                    </span>
                                    <span className="text-sm text-[var(--text-muted)] block mt-2 leading-relaxed">
                                        Saldo awal ditambah semua pemasukan dikurangi semua pengeluaran yang sudah diterbitkan.
                                    </span>
                                </CardContent>
                            </Card>
                        </div>
                    </Reveal>

                    {/* Bagian 2: Grafik Batang Arus Kas Bulanan (SVG Murni) & Tabel Aksesibilitas */}
                    <Card className="bg-[var(--bg-surface)] border-[var(--border-hairline)] shadow-xl overflow-hidden">
                        <CardHeader className="p-6 pb-2 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-lg font-bold text-[var(--text-main)] flex items-center gap-2">
                                    <BarChart3 className="w-5 h-5 text-[var(--accent)]" />
                                    Grafik Arus Kas Bulanan ({selectedYear})
                                </CardTitle>
                                <CardDescription className="text-xs text-[var(--text-muted)] mt-0.5">
                                    Perbandingan nominal arus kas per bulan: Pemasukan (Arsir Padat Emas) vs Pengeluaran (Garis Diagonal Koral).
                                </CardDescription>
                            </div>

                            <div className="flex items-center gap-3">
                                {/* Toggle Tampilkan Tabel Alternatif */}
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setShowAccessibleTable((prev) => !prev)}
                                    className="text-xs min-h-[40px] cursor-pointer"
                                >
                                    <TableIcon className="w-3.5 h-3.5 mr-1.5" />
                                    {showAccessibleTable ? 'Sembunyikan Tabel Data' : 'Tampilkan Tabel Data'}
                                </Button>

                                {/* Pilihan Tahun */}
                                <Listbox
                                    label="Tahun grafik"
                                    value={String(selectedYear)}
                                    onChange={(v) => setSelectedYear(Number(v))}
                                    options={availableYears.map((y) => ({ value: String(y), label: `Tahun ${y}` }))}
                                    className="min-w-[10rem]"
                                />
                            </div>
                        </CardHeader>

                        <CardContent className="p-6">
                            {summaryLoading ? (
                                <div className="h-64 flex flex-col items-center justify-center gap-3">
                                    <Spinner />
                                    <p className="text-xs text-[var(--text-muted)]">Memuat visual grafik arus kas...</p>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    {/* Visual SVG Bar Chart */}
                                    <div className="w-full overflow-x-auto pb-2">
                                        <div className="min-w-[680px]">
                                            <svg
                                                viewBox="0 0 780 230"
                                                className="w-full h-60 overflow-visible"
                                                role="img"
                                                aria-label={`Grafik arus kas bulanan tahun ${selectedYear}`}
                                            >
                                                <defs>
                                                    <pattern
                                                        id="expense-stripes"
                                                        width="6"
                                                        height="6"
                                                        patternTransform="rotate(45 0 0)"
                                                        patternUnits="userSpaceOnUse"
                                                    >
                                                        <line x1="0" y1="0" x2="0" y2="6" stroke="var(--danger)" strokeWidth="2.5" />
                                                    </pattern>
                                                </defs>

                                                {/* Skala Sumbu Y */}
                                                <text x="58" y="24" textAnchor="end" fontSize="10" fill="var(--text-muted)" className="tabular-nums">
                                                    {formatRupiah(maxMonthlyVal)}
                                                </text>
                                                <text x="58" y="99" textAnchor="end" fontSize="10" fill="var(--text-muted)" className="tabular-nums">
                                                    {formatRupiah(Math.round(maxMonthlyVal / 2))}
                                                </text>
                                                <text x="58" y="174" textAnchor="end" fontSize="10" fill="var(--text-muted)" className="tabular-nums">
                                                    Rp 0
                                                </text>

                                                {/* Garis Bantu Grid Horizontal */}
                                                <line x1="66" y1="20" x2="765" y2="20" stroke="var(--border-hairline)" strokeDasharray="4 4" />
                                                <line x1="66" y1="95" x2="765" y2="95" stroke="var(--border-hairline)" strokeDasharray="4 4" />
                                                <line x1="66" y1="170" x2="765" y2="170" stroke="var(--border-strong)" strokeWidth="1.5" />

                                                {/* Batang Per Bulan (tinggi minimum 8px untuk nilai > 0) */}
                                                {monthlyData.map((m, idx) => {
                                                    const groupX = 82 + idx * 56
                                                    const barW = 15
                                                    const maxBarH = 145

                                                    const incH = m.income > 0 ? Math.max(8, (m.income / maxMonthlyVal) * maxBarH) : 0
                                                    const expH = m.expense > 0 ? Math.max(8, (m.expense / maxMonthlyVal) * maxBarH) : 0

                                                    const incY = 170 - incH
                                                    const expY = 170 - expH

                                                    return (
                                                        <g key={m.month}>
                                                            {incH > 0 && (
                                                                <rect
                                                                    x={groupX}
                                                                    y={incY}
                                                                    width={barW}
                                                                    height={incH}
                                                                    rx={3}
                                                                    fill="var(--primary)"
                                                                    stroke="var(--accent-hover)"
                                                                    strokeWidth="0.5"
                                                                >
                                                                    <title>{`${MONTH_FULL_NAMES[idx]} - Masuk: ${formatRupiah(m.income)}`}</title>
                                                                </rect>
                                                            )}
                                                            {expH > 0 && (
                                                                <rect
                                                                    x={groupX + barW + 3}
                                                                    y={expY}
                                                                    width={barW}
                                                                    height={expH}
                                                                    rx={3}
                                                                    fill="url(#expense-stripes)"
                                                                    stroke="var(--danger)"
                                                                    strokeWidth="1"
                                                                >
                                                                    <title>{`${MONTH_FULL_NAMES[idx]} - Keluar: ${formatRupiah(m.expense)}`}</title>
                                                                </rect>
                                                            )}
                                                            <text
                                                                x={groupX + barW}
                                                                y="192"
                                                                textAnchor="middle"
                                                                fontSize="11"
                                                                fontWeight="600"
                                                                fill="var(--text-muted)"
                                                            >
                                                                {MONTH_NAMES[idx]}
                                                            </text>
                                                        </g>
                                                    )
                                                })}
                                            </svg>
                                        </div>
                                    </div>

                                    {/* Legenda Grafik dengan Pola Visual */}
                                    <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-hairline)]">
                                        <div className="flex items-center gap-2">
                                            <span className="w-3.5 h-3.5 rounded-sm bg-[var(--primary)] border border-[var(--accent-hover)] shadow-sm" />
                                            <span className="font-medium text-[var(--text-main)]">Pemasukan (Padat Emas)</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span
                                                className="w-3.5 h-3.5 rounded-sm border border-[var(--danger)] shadow-sm"
                                                style={{
                                                    backgroundImage: 'repeating-linear-gradient(45deg, var(--danger), var(--danger) 2px, transparent 2px, transparent 4px)',
                                                }}
                                            />
                                            <span className="font-medium text-[var(--text-main)]">Pengeluaran (Garis Diagonal Koral)</span>
                                        </div>
                                    </div>

                                    {/* TABEL ALTERNATIF AKSESIBEL (Screen Reader & Toggle Pengguna) */}
                                    <div className={showAccessibleTable ? 'block pt-4 border-t border-[var(--border-hairline)]' : 'sr-only'}>
                                        <h3 className="text-sm font-bold text-[var(--text-main)] mb-3">
                                            Tabel Ringkasan Data Bulanan Tahun {selectedYear}
                                        </h3>
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-xs border-collapse">
                                                <caption className="sr-only">
                                                    Rincian pemasukan, pengeluaran, dan saldo bersih per bulan untuk tahun {selectedYear}
                                                </caption>
                                                <thead>
                                                    <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)] uppercase font-semibold">
                                                        <th className="py-2 px-3">Bulan</th>
                                                        <th className="py-2 px-3 text-right">Pemasukan</th>
                                                        <th className="py-2 px-3 text-right">Pengeluaran</th>
                                                        <th className="py-2 px-3 text-right">Selisih Bersih</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-[var(--border-hairline)]">
                                                    {monthlyData.map((m, i) => (
                                                        <tr key={m.month} className="hover:bg-white/5">
                                                            <td className="py-2.5 px-3 font-medium text-[var(--text-main)]">
                                                                {MONTH_FULL_NAMES[i]}
                                                            </td>
                                                            <td className="py-2.5 px-3 text-right text-[var(--success)] font-sans tabular-nums">
                                                                {formatRupiah(m.income)}
                                                            </td>
                                                            <td className="py-2.5 px-3 text-right text-[var(--danger)] font-sans tabular-nums">
                                                                {formatRupiah(m.expense)}
                                                            </td>
                                                            <td
                                                                className={`py-2.5 px-3 text-right font-sans tabular-nums font-semibold ${m.net >= 0 ? 'text-[var(--primary)]' : 'text-[var(--danger)]'
                                                                    }`}
                                                            >
                                                                {formatRupiah(m.net)}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Bagian 3: Daftar Transaksi Publik Terperinci */}
                    <div className="space-y-6 pt-6 border-t border-[var(--border-hairline)]">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <h2 className="text-2xl font-bold text-[var(--text-main)] tracking-tight">
                                    Buku Transaksi Kas Terbuka
                                </h2>
                                <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                                    Daftar transaksi kas resmi yang telah disetujui dan diterbitkan.
                                </p>
                            </div>

                            <span className="text-xs text-[var(--text-muted)] px-3 py-1 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-lg self-start sm:self-auto">
                                Total {totalItems} Transaksi Terpublikasi
                            </span>
                        </div>

                        {/* Filter Bar */}
                        <Card className="bg-[var(--bg-surface)] border-[var(--border-hairline)]">
                            <CardContent className="p-4">
                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                        <Listbox
                                            label="Bulan"
                                            value={filterMonthPart}
                                            disabled={!filterYearPart}
                                            onChange={(v) => { setFilterMonthPart(v); setCurrentPage(1) }}
                                            options={[
                                                { value: '', label: 'Semua Bulan' },
                                                ...MONTH_FULL_NAMES.map((name, idx) => ({ value: String(idx + 1).padStart(2, '0'), label: name })),
                                            ]}
                                        />
                                        <Listbox
                                            label="Tahun"
                                            value={filterYearPart}
                                            onChange={(v) => {
                                                setFilterYearPart(v)
                                                if (!v) setFilterMonthPart('')
                                                setCurrentPage(1)
                                            }}
                                            options={[{ value: '', label: 'Semua Tahun' }, ...availableYears.map((y) => ({ value: String(y), label: String(y) }))]}
                                        />
                                        <Listbox
                                            label="Kategori"
                                            value={filterCategory}
                                            onChange={(v) => { setFilterCategory(v); setCurrentPage(1) }}
                                            options={[
                                                { value: '', label: 'Semua Kategori' },
                                                ...categories.map((c) => ({ value: String(c.id), label: `${c.name} (${c.type === 'income' ? 'Masuk' : 'Keluar'})` })),
                                            ]}
                                        />
                                    </div>
                                    <FilterChips
                                        label="Jenis transaksi"
                                        value={filterType}
                                        onChange={(v) => { setFilterType(v); setCurrentPage(1) }}
                                        options={[
                                            { value: '', label: 'Semua Jenis' },
                                            { value: 'income', label: 'Pemasukan' },
                                            { value: 'expense', label: 'Pengeluaran' },
                                        ]}
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        {/* Tabel Transaksi Publik */}
                        {txLoading ? (
                            <div className="p-16 flex flex-col items-center justify-center gap-3">
                                <Spinner />
                                <p className="text-xs text-[var(--text-muted)]">Memuat buku transaksi kas...</p>
                            </div>
                        ) : transactions.length === 0 ? (
                            <EmptyState
                                icon={<Wallet className="w-8 h-8 text-[var(--accent)]" />}
                                title="Tidak Ada Transaksi yang Sesuai"
                                description="Belum ada transaksi kas terpublikasi untuk kriteria bulan atau kategori ini."
                            />
                        ) : (
                            <div className="space-y-4">
                                <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl overflow-hidden shadow-xl">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                                                    <th className="py-3.5 px-4">Tanggal</th>
                                                    <th className="py-3.5 px-4">Jenis & Kategori</th>
                                                    <th className="py-3.5 px-4">Keterangan</th>
                                                    <th className="py-3.5 px-4">Pihak / Donatur</th>
                                                    <th className="py-3.5 px-4 text-right">Nominal (Rp)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                                                {transactions.map((tx) => {
                                                    const isIncome = tx.type === 'income'
                                                    return (
                                                        <tr key={tx.id} className="hover:bg-white/5 transition-colors">
                                                            <td className="py-4 px-4 whitespace-nowrap text-xs text-[var(--text-muted)] font-medium">
                                                                {formatDate(tx.transaction_date)}
                                                            </td>
                                                            <td className="py-4 px-4 whitespace-nowrap">
                                                                <div className="flex items-center gap-2">
                                                                    <span
                                                                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${isIncome
                                                                            ? 'bg-[var(--success-surface)] text-[var(--success)] border border-[var(--success-border)]'
                                                                            : 'bg-[var(--danger-surface)] text-[var(--danger)] border border-[var(--danger-border)]'
                                                                            }`}
                                                                    >
                                                                        {isIncome ? 'Masuk' : 'Keluar'}
                                                                    </span>
                                                                    <span className="text-xs text-[var(--text-main)] font-medium">
                                                                        {tx.category}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td className="py-4 px-4 max-w-sm">
                                                                <p className="font-semibold text-[var(--text-main)]">{tx.description}</p>
                                                                {tx.is_correction && (
                                                                    <div className="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[var(--warning-surface)] border border-[var(--warning-border)] text-[11px] text-[var(--warning-text)]">
                                                                        <RotateCcw className="w-3 h-3 shrink-0" />
                                                                        <span>Koreksi: {tx.correction_reason || 'Penyelarasan pembukuan'}</span>
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="py-4 px-4 whitespace-nowrap text-xs text-[var(--text-muted)]">
                                                                {tx.counterparty_label || '-'}
                                                            </td>
                                                            <td className="py-4 px-4 text-right whitespace-nowrap font-sans tabular-nums font-bold">
                                                                <span className={isIncome ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                                                                    {isIncome ? '+' : '-'} {formatRupiah(tx.amount)}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Paginasi Transaksi */}
                                {lastPage > 1 && (
                                    <div className="flex items-center justify-between p-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl text-xs text-[var(--text-muted)]">
                                        <span>
                                            Halaman {currentPage} dari {lastPage}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                disabled={currentPage <= 1}
                                                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                                className="min-h-[40px]"
                                            >
                                                Sebelumnya
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                disabled={currentPage >= lastPage}
                                                onClick={() => setCurrentPage((p) => Math.min(lastPage, p + 1))}
                                                className="min-h-[40px]"
                                            >
                                                Selanjutnya
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    )
}