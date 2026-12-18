import { useMemo, useRef, useState } from 'react'
import { Download, FileSpreadsheet, FileText, Upload, CheckCircle2, AlertTriangle, Copy as CopyIcon } from 'lucide-react'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, FilterChips, Select } from '@/components/ui'
import { formatRupiah } from '@/lib/format'
import {
  ApiError,
  commitAdminFinanceImport,
  downloadAdminFinanceImportTemplate,
  downloadAdminFinanceRange,
  previewAdminFinanceImport,
  type FinanceExportFormat,
  type FinanceImportPreview,
} from '@/lib/api'

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

type Toaster = (message: string, type?: 'success' | 'error' | 'info') => void

function errMsg(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback
}

function MonthPicker({ label, value, onChange, years }: { label: string; value: string; onChange: (v: string) => void; years: number[] }) {
  const [y, m] = value.split('-')
  return (
    <div className="grid grid-cols-2 gap-2">
      <Select label={`${label} (bulan)`} value={m} onChange={(e) => onChange(`${y}-${e.target.value}`)}
        options={MONTHS.map((n, i) => ({ value: String(i + 1).padStart(2, '0'), label: n }))} />
      <Select label={`${label} (tahun)`} value={y} onChange={(e) => onChange(`${e.target.value}-${m}`)}
        options={years.map((yy) => ({ value: String(yy), label: String(yy) }))} />
    </div>
  )
}

/** Ekspor rentang bulan (Excel/PDF) dan impor Excel dengan pratinjau; impor hanya menghasilkan draf. */
export function FinanceToolsPanel({ canImport, showToast, onImported }: { canImport: boolean; showToast: Toaster; onImported: () => void }) {
  const now = new Date()
  const thisYear = now.getFullYear()
  const years = useMemo(() => Array.from({ length: 6 }, (_, i) => thisYear - 4 + i), [thisYear])
  const currentMonth = String(now.getMonth() + 1).padStart(2, '0')

  const [preset, setPreset] = useState<'q1' | 'q2' | 'q3' | 'q4' | 'custom'>('custom')
  const [presetYear, setPresetYear] = useState(String(thisYear))
  const [from, setFrom] = useState(`${thisYear}-01`)
  const [to, setTo] = useState(`${thisYear}-${currentMonth}`)
  const [format, setFormat] = useState<FinanceExportFormat>('xlsx')
  const [downloading, setDownloading] = useState(false)

  const range = useMemo(() => {
    if (preset === 'custom') return { from, to }
    const q = Number(preset.slice(1))
    const start = (q - 1) * 3 + 1
    return { from: `${presetYear}-${String(start).padStart(2, '0')}`, to: `${presetYear}-${String(start + 2).padStart(2, '0')}` }
  }, [preset, presetYear, from, to])

  const rangeInvalid = range.from > range.to

  const handleDownload = async () => {
    if (rangeInvalid) {
      showToast('Bulan awal tidak boleh setelah bulan akhir.', 'error')
      return
    }
    setDownloading(true)
    try {
      await downloadAdminFinanceRange(range.from, range.to, format)
      showToast(`Laporan ${format === 'pdf' ? 'PDF' : 'Excel'} berhasil diunduh.`, 'success')
    } catch (e) {
      showToast(errMsg(e, 'Gagal mengunduh laporan.'), 'error')
    } finally {
      setDownloading(false)
    }
  }

  // Impor
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [committing, setCommitting] = useState(false)
  const [preview, setPreview] = useState<FinanceImportPreview | null>(null)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setPreview(null)
    setPreviewing(true)
    try {
      setPreview(await previewAdminFinanceImport(file))
    } catch (e) {
      showToast(errMsg(e, 'Berkas tidak dapat dibaca. Pastikan berformat .xlsx (maks. 2 MB).'), 'error')
    } finally {
      setPreviewing(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const handleCommit = async () => {
    if (!preview) return
    setCommitting(true)
    try {
      const res = await commitAdminFinanceImport(preview.token)
      showToast(res.message, 'success')
      setPreview(null)
      onImported()
    } catch (e) {
      showToast(errMsg(e, 'Gagal mengimpor transaksi.'), 'error')
    } finally {
      setCommitting(false)
    }
  }

  const statusStyle = (st: string) =>
    st === 'ok'
      ? 'text-[var(--success-text)]'
      : st === 'duplicate'
        ? 'text-[var(--warning-text)]'
        : 'text-[var(--danger-text)]'
  const statusLabel = (st: string) => (st === 'ok' ? 'Siap' : st === 'duplicate' ? 'Duplikat' : 'Galat')

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      <Card className="bg-[var(--bg-surface)] border-[var(--border-hairline)]">
        <CardHeader className="p-4 sm:p-5 pb-3 border-b border-[var(--border-hairline)]">
          <CardTitle className="text-base font-bold text-[var(--text-main)]">Laporan Rentang Bulan</CardTitle>
          <CardDescription className="text-xs text-[var(--text-muted)] mt-0.5">
            Unduh kas terbit per triwulan atau rentang bulan bebas (maksimal 36 bulan) dalam Excel atau PDF.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <FilterChips
            label="Pilih rentang laporan"
            value={preset}
            onChange={(v) => setPreset(v as typeof preset)}
            options={[
              { value: 'q1', label: 'Triwulan 1' },
              { value: 'q2', label: 'Triwulan 2' },
              { value: 'q3', label: 'Triwulan 3' },
              { value: 'q4', label: 'Triwulan 4' },
              { value: 'custom', label: 'Pilih bulan' },
            ]}
          />
          {preset === 'custom' ? (
            <div className="grid grid-cols-1 gap-3">
              <MonthPicker label="Dari" value={from} onChange={setFrom} years={years} />
              <MonthPicker label="Sampai" value={to} onChange={setTo} years={years} />
            </div>
          ) : (
            <Select label="Tahun" value={presetYear} onChange={(e) => setPresetYear(e.target.value)}
              options={years.map((y) => ({ value: String(y), label: String(y) }))} />
          )}
          <p className={rangeInvalid ? 'text-xs text-[var(--danger-text)]' : 'text-xs text-[var(--text-muted)]'} role={rangeInvalid ? 'alert' : undefined}>
            {rangeInvalid ? 'Bulan awal tidak boleh setelah bulan akhir.' : `Rentang: ${range.from} s.d. ${range.to}`}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Format berkas" className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border-strong)] p-1 bg-[var(--bg-base)]">
              {([['xlsx', 'Excel', FileSpreadsheet], ['pdf', 'PDF', FileText]] as const).map(([k, label, Icon]) => (
                <button key={k} type="button" aria-pressed={format === k} onClick={() => setFormat(k)}
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-[8px] text-sm font-semibold cursor-pointer transition-colors ${format === k ? 'bg-[var(--primary)] text-[var(--primary-text)]' : 'text-[var(--text-muted)]'}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" />{label}
                </button>
              ))}
            </div>
            <Button type="button" variant="primary" size="sm" onClick={() => void handleDownload()} disabled={downloading || rangeInvalid} className="min-h-[44px]">
              <Download className="w-4 h-4 mr-2" aria-hidden="true" />
              {downloading ? 'Mengunduh...' : 'Unduh laporan'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {canImport && (
        <Card className="bg-[var(--bg-surface)] border-[var(--border-hairline)]">
          <CardHeader className="p-4 sm:p-5 pb-3 border-b border-[var(--border-hairline)]">
            <CardTitle className="text-base font-bold text-[var(--text-main)]">Impor dari Excel</CardTitle>
            <CardDescription className="text-xs text-[var(--text-muted)] mt-0.5">
              Unggah berkas .xlsx (maks. 2 MB). Kolom dikenali dari judulnya, urutannya boleh berbeda. Hasil impor selalu berupa draf yang harus diterbitkan manual.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="secondary" size="sm" className="min-h-[44px]" onClick={() => void downloadAdminFinanceImportTemplate().catch((e) => showToast(errMsg(e, 'Gagal mengunduh templat.'), 'error'))}>
                <Download className="w-4 h-4 mr-2" aria-hidden="true" />Unduh templat
              </Button>
              <input ref={fileRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" id="finance-import-file" onChange={(e) => void handleFile(e.target.files?.[0])} />
              <Button type="button" variant="primary" size="sm" className="min-h-[44px]" disabled={previewing} onClick={() => fileRef.current?.click()}>
                <Upload className="w-4 h-4 mr-2" aria-hidden="true" />{previewing ? 'Membaca berkas...' : 'Pilih berkas Excel'}
              </Button>
            </div>

            {preview && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">Total {preview.summary.total}</span>
                  <span className="px-2.5 py-1 rounded-full bg-[var(--success-surface)] border border-[var(--success-border)] text-[var(--success-text)]">Siap {preview.summary.valid}</span>
                  <span className="px-2.5 py-1 rounded-full bg-[var(--warning-surface)] border border-[var(--warning-border)] text-[var(--warning-text)]">Duplikat {preview.summary.duplicate}</span>
                  <span className="px-2.5 py-1 rounded-full bg-[var(--danger-surface)] border border-[var(--danger-border)] text-[var(--danger-text)]">Galat {preview.summary.error}</span>
                </div>
                <div className="max-h-72 overflow-auto rounded-[var(--radius-sm)] border border-[var(--border-hairline)]">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                      <tr><th className="px-3 py-2 text-left">Baris</th><th className="px-3 py-2 text-left">Tanggal</th><th className="px-3 py-2 text-left">Keterangan</th><th className="px-3 py-2 text-left">Kategori</th><th className="px-3 py-2 text-right">Nominal</th><th className="px-3 py-2 text-left">Status</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {preview.rows.map((r) => (
                        <tr key={`${r.sheet}-${r.row_number}`}>
                          <td className="px-3 py-2 tabular-nums">{r.row_number}</td>
                          <td className="px-3 py-2 tabular-nums whitespace-nowrap">{r.parsed.transaction_date ?? '-'}</td>
                          <td className="px-3 py-2 max-w-[180px] truncate">{r.parsed.description ?? '-'}</td>
                          <td className="px-3 py-2">{r.parsed.category ?? '-'}</td>
                          <td className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${r.parsed.type === 'expense' ? 'text-[var(--danger-text)]' : 'text-[var(--success-text)]'}`}>
                            {r.parsed.amount != null ? `${r.parsed.type === 'expense' ? '-' : '+'} ${formatRupiah(r.parsed.amount)}` : '-'}
                          </td>
                          <td className={`px-3 py-2 font-semibold ${statusStyle(r.status)}`}>
                            <span className="inline-flex items-center gap-1">
                              {r.status === 'ok' ? <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> : r.status === 'duplicate' ? <CopyIcon className="w-3.5 h-3.5" aria-hidden="true" /> : <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}
                              {statusLabel(r.status)}
                            </span>
                            <span className="block font-normal text-[var(--text-muted)]">{r.message}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="primary" size="sm" className="min-h-[44px]" disabled={committing || preview.summary.valid === 0} onClick={() => void handleCommit()}>
                    {committing ? 'Mengimpor...' : `Impor ${preview.summary.valid} transaksi sebagai draf`}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" className="min-h-[44px]" onClick={() => setPreview(null)}>Batal</Button>
                  <span className="text-xs text-[var(--text-muted)]">Baris duplikat dan galat dilewati.</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
