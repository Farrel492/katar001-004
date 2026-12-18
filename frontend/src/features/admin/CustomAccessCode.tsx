import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { ApiError, setAdminFinanceCustomCode, type FinanceSettingData } from '@/lib/api'

type Toaster = (message: string, type?: 'success' | 'error' | 'info') => void

function hint(code: string): string | null {
  if (!code) return null
  if (code.length < 6) return 'Minimal 6 karakter.'
  if (!/^[A-Za-z0-9-]+$/.test(code)) return 'Hanya huruf, angka, dan tanda strip.'
  if (/^(.)\1+$/.test(code.replace(/-/g, ''))) return 'Hindari karakter yang sama berulang.'
  if (/^\d+$/.test(code.replace(/-/g, '')) && code.replace(/-/g, '').length < 8) return 'Kode angka saja mudah ditebak; tambahkan huruf.'
  return null
}

/** Kode akses warga kustom (6-32 karakter). Pemeriksaan kekuatan akhir tetap dilakukan server. */
export function CustomAccessCode({ onSaved, showToast }: { onSaved: (s: FinanceSettingData) => void; showToast: Toaster }) {
  const [code, setCode] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const local = hint(code)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const res = await setAdminFinanceCustomCode(code.trim())
      onSaved(res)
      setCode('')
      showToast(res.message || 'Kode akses warga kustom disimpan.', 'success')
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? (err.data as { errors?: Record<string, string[]> } | null)?.errors?.code?.[0] || err.message
          : 'Gagal menyimpan kode.'
      setError(msg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--bg-base)] border border-[var(--border-hairline)] space-y-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-main)]">
        <KeyRound className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
        Atau buat kode sendiri
      </div>
      <Input
        label="Kode baru (6-32 karakter)"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="contoh: KATAR-2027"
        autoComplete="off"
        helperText={local ?? 'Huruf, angka, dan tanda strip. Kode yang terlalu mudah ditebak akan ditolak.'}
        errorMessage={error ?? undefined}
        maxLength={32}
      />
      <Button type="submit" variant="secondary" size="sm" disabled={saving || code.trim().length < 6 || Boolean(local)} className="min-h-[44px]">
        {saving ? 'Menyimpan...' : 'Simpan kode kustom'}
      </Button>
      <p className="text-xs text-[var(--text-muted)]">Menyimpan kode baru mengunci kembali semua perangkat warga hingga memasukkan kode baru.</p>
    </form>
  )
}
