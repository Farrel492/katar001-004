import { useCallback, useEffect, useState } from 'react'
import { History, ChevronLeft, ChevronRight, RotateCcw, Trash2 } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  DatePicker,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Toast,
} from '@/components/ui'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  ApiError,
  getAuditLogOptions,
  getAuditLogs,
  deleteAuditLogs,
  markActivitySeen,
  type AuditLogItem,
  type AuditLogOptions,
} from '@/lib/api'
import { formatDateTime } from '@/lib/format'

const RETENTION_MONTHS = 12

const PURGE_CHOICES: Array<{ key: string; label: string; mode: 'all' | 'older_than'; months?: number }> = [
  { key: 'm1', label: 'Lebih lama dari 1 bulan', mode: 'older_than', months: 1 },
  { key: 'm3', label: 'Lebih lama dari 3 bulan', mode: 'older_than', months: 3 },
  { key: 'm6', label: 'Lebih lama dari 6 bulan', mode: 'older_than', months: 6 },
  { key: 'all', label: 'Seluruh riwayat', mode: 'all' },
]

export default function AdminActivityLogPage() {
  useDocumentTitle('Log Aktivitas', true)

  const [options, setOptions] = useState<AuditLogOptions>({ actions: [], users: [] })
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [userId, setUserId] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)

  const [rows, setRows] = useState<AuditLogItem[]>([])
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [rangeFrom, setRangeFrom] = useState<number | null>(null)
  const [rangeTo, setRangeTo] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getAuditLogOptions()
      .then(setOptions)
      .catch(() => {
        /* filter tetap bisa dipakai tanpa daftar pilihan */
      })
  }, [])

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await getAuditLogs({ from, to, user_id: userId, action, page })
      setRows(res.data)
      setLastPage(res.last_page)
      setTotal(res.total)
      setRangeFrom(res.from)
      setRangeTo(res.to)
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat log aktivitas.')
    } finally {
      setIsLoading(false)
    }
  }, [from, to, userId, action, page])

  useEffect(() => {
    void load()
  }, [load])

  // Membuka halaman ini menandai semua aktivitas sebagai sudah dilihat (badge sidebar hilang)
  useEffect(() => {
    markActivitySeen().catch(() => { })
  }, [])

  const [purgeOpen, setPurgeOpen] = useState(false)
  const [purgeChoice, setPurgeChoice] = useState('m3')
  const [purgeConfirm, setPurgeConfirm] = useState('')
  const [purgeBusy, setPurgeBusy] = useState(false)
  const [purgeError, setPurgeError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const closePurge = () => {
    if (purgeBusy) return
    setPurgeOpen(false)
    setPurgeConfirm('')
    setPurgeError(null)
  }

  const submitPurge = async () => {
    const choice = PURGE_CHOICES.find((c) => c.key === purgeChoice)
    if (!choice || purgeConfirm.trim().toUpperCase() !== 'HAPUS') return
    setPurgeBusy(true)
    setPurgeError(null)
    try {
      const res = await deleteAuditLogs({ mode: choice.mode, months: choice.months, confirm: 'HAPUS' })
      setPurgeOpen(false)
      setPurgeConfirm('')
      setPage(1)
      setToast(`${res.deleted} catatan dihapus.`)
      window.setTimeout(() => setToast(null), 4500)
      await load()
    } catch (err: unknown) {
      setPurgeError(err instanceof ApiError ? err.message : 'Gagal menghapus riwayat.')
    } finally {
      setPurgeBusy(false)
    }
  }

  const dateInvalid = Boolean(from && to && from > to)
  const hasFilter = Boolean(from || to || userId || action)

  const resetFilters = () => {
    setFrom('')
    setTo('')
    setUserId('')
    setAction('')
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Log Aktivitas"
        description="Riwayat seluruh aktivitas akun pengurus di panel admin. Hanya terlihat oleh superadmin."
        actions={
          <Button type="button" variant="danger" size="sm" onClick={() => setPurgeOpen(true)} className="min-h-[44px]">
            <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
            Hapus Riwayat
          </Button>
        }
      />
      <Toast message={toast} type="success" onDismiss={() => setToast(null)} />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <DatePicker
              label="Dari tanggal"
              value={from}
              maxDate={new Date().toISOString().slice(0, 10)}
              onChange={(v) => {
                setFrom(v)
                setPage(1)
              }}
            />
            <DatePicker
              label="Sampai tanggal"
              value={to}
              maxDate={new Date().toISOString().slice(0, 10)}
              errorMessage={dateInvalid ? 'Tanggal akhir harus setelah tanggal awal.' : undefined}
              onChange={(v) => {
                setTo(v)
                setPage(1)
              }}
            />
            <Select
              label="Akun"
              value={userId}
              onChange={(e) => {
                setUserId(e.target.value)
                setPage(1)
              }}
              options={[
                { value: '', label: 'Semua akun' },
                ...options.users.map((u) => ({ value: String(u.id), label: `${u.name} (${u.username})` })),
              ]}
            />
            <Select
              label="Jenis aktivitas"
              value={action}
              onChange={(e) => {
                setAction(e.target.value)
                setPage(1)
              }}
              options={[
                { value: '', label: 'Semua aktivitas' },
                ...options.actions.map((a) => ({ value: a.key, label: a.label })),
              ]}
            />
          </div>
          {hasFilter && (
            <div className="mt-4">
              <Button type="button" variant="secondary" size="sm" onClick={resetFilters} className="min-h-[44px]">
                <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                Atur ulang filter
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Gagal Memuat Log" message={error} retryLabel="Coba lagi" onRetry={load} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<History className="h-8 w-8 text-[var(--accent)]" />}
          title="Tidak Ada Aktivitas"
          description={hasFilter ? 'Tidak ada catatan yang cocok dengan filter ini.' : 'Belum ada aktivitas tercatat.'}
        />
      ) : (
        <Card className="overflow-hidden">
          {/* Tabel (laptop) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm" aria-label="Tabel Log Aktivitas">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/80 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th scope="col" className="px-6 py-4">Waktu</th>
                  <th scope="col" className="px-6 py-4">Akun</th>
                  <th scope="col" className="px-6 py-4">Aktivitas</th>
                  <th scope="col" className="px-6 py-4">Alamat IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-6 py-3.5 tabular-nums text-[var(--text-muted)]">
                      {formatDateTime(r.created_at)}
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="font-semibold text-[var(--text-main)]">{r.actor_name}</span>
                      {r.actor_username && (
                        <span className="block text-xs text-[var(--text-faint)]">{r.actor_username}</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-[var(--text-main)]">{r.label_id}</td>
                    <td className="px-6 py-3.5 font-mono text-xs text-[var(--text-muted)]">{r.ip_address ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Kartu (HP) */}
          <ul className="divide-y divide-[var(--border-hairline)] md:hidden">
            {rows.map((r) => (
              <li key={r.id} className="space-y-1 px-4 py-3.5">
                <p className="text-sm text-[var(--text-main)]">
                  <span className="font-semibold">{r.actor_name}</span> <span className="text-[var(--text-muted)]">{r.label_id.toLowerCase()}</span>
                </p>
                <p className="text-xs tabular-nums text-[var(--text-faint)]">
                  {formatDateTime(r.created_at)}
                  {r.ip_address ? ` · ${r.ip_address}` : ''}
                </p>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-3 border-t border-[var(--border-hairline)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-xs text-[var(--text-muted)]">
              Menampilkan {rangeFrom ?? 0}–{rangeTo ?? 0} dari {total} catatan
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-[44px]"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </Button>
              <span className="min-w-[88px] text-center text-sm tabular-nums text-[var(--text-main)]">
                {page} / {lastPage}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page >= lastPage}
                onClick={() => setPage((p) => p + 1)}
                className="min-h-[44px]"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      <p className="text-xs text-[var(--text-faint)]">
        Catatan lebih lama dari {RETENTION_MONTHS} bulan dihapus otomatis untuk menjaga ukuran penyimpanan.
      </p>

      <Modal
        isOpen={purgeOpen}
        onClose={closePurge}
        title="Hapus Riwayat Aktivitas"
        description="Catatan yang dihapus tidak bisa dikembalikan. Penghapusan ini sendiri tetap dicatat."
        size="md"
      >
        <div className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold text-[var(--text-main)]">Yang dihapus</legend>
            {PURGE_CHOICES.map((c) => (
              <label key={c.key} className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-base)] px-3.5 text-sm text-[var(--text-main)] has-[:checked]:border-[var(--danger)] has-[:checked]:bg-[var(--bg-surface)]">
                <input
                  type="radio"
                  name="purge-range"
                  value={c.key}
                  checked={purgeChoice === c.key}
                  onChange={() => setPurgeChoice(c.key)}
                  className="h-4 w-4 accent-[var(--danger)]"
                />
                {c.label}
              </label>
            ))}
          </fieldset>
          <Input
            label='Ketik "HAPUS" untuk melanjutkan'
            value={purgeConfirm}
            onChange={(e) => setPurgeConfirm(e.target.value)}
            autoComplete="off"
            errorMessage={purgeError ?? undefined}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={closePurge} disabled={purgeBusy} className="min-h-[44px]">
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => void submitPurge()}
              disabled={purgeBusy || purgeConfirm.trim().toUpperCase() !== 'HAPUS'}
              className="min-h-[44px]"
            >
              {purgeBusy ? 'Menghapus...' : 'Hapus Sekarang'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
