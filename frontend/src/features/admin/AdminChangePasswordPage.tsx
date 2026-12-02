import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound, Eye, EyeOff, CheckCircle2, AlertTriangle, Loader2, Circle } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  Toast,
} from '@/components/ui'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext'
import { ApiError, changeAdminPassword } from '@/lib/api'

export default function AdminChangePasswordPage() {
  useDocumentTitle('Ganti Kata Sandi', true)

  const { currentUser, refreshUser } = useAdminAuth()
  const navigate = useNavigate()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  const isForced = Boolean(currentUser?.must_change_password)
  const usernameLower = (currentUser?.username ?? '').toLowerCase()

  // Cek aturan kata sandi secara langsung
  const hasMinLength = newPassword.length >= 12
  const noUsername =
    newPassword.length === 0 ||
    usernameLower === '' ||
    !newPassword.toLowerCase().includes(usernameLower)
  const notSameAsOld =
    newPassword.length === 0 ||
    currentPassword.length === 0 ||
    newPassword !== currentPassword
  const matchesConfirmation =
    confirmPassword.length > 0 && newPassword === confirmPassword

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setGeneralError(null)
    setFieldErrors({})

    const localErrors: Record<string, string[]> = {}
    if (!currentPassword) {
      localErrors.current_password = ['Kata sandi saat ini wajib diisi.']
    }
    if (!hasMinLength) {
      localErrors.password = ['Kata sandi baru minimal 12 karakter.']
    } else if (!noUsername) {
      localErrors.password = ['Kata sandi baru tidak boleh mengandung username Anda.']
    } else if (!notSameAsOld) {
      localErrors.password = ['Kata sandi baru tidak boleh sama dengan kata sandi saat ini.']
    }
    if (newPassword !== confirmPassword) {
      localErrors.password_confirmation = ['Ulangi kata sandi baru tidak cocok.']
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors)
      return
    }

    setIsSubmitting(true)
    try {
      await changeAdminPassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      })

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setToastMsg('Kata sandi berhasil diperbarui.')

      await refreshUser()
      navigate('/admin', { replace: true })
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 422) {
        const payload = err.data as { message?: string; errors?: Record<string, string[]> } | null
        const rawErrors = payload?.errors ?? {}
        const mappedErrors: Record<string, string[]> = { ...rawErrors }
        if (rawErrors.old_password && !mappedErrors.current_password) {
          mappedErrors.current_password = rawErrors.old_password
        }
        setFieldErrors(mappedErrors)
        setGeneralError(payload?.message || 'Periksa kembali isian kata sandi Anda.')
      } else if (err instanceof ApiError) {
        setGeneralError(err.message)
      } else {
        setGeneralError('Gagal memperbarui kata sandi. Silakan coba lagi.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const currentPwError = fieldErrors.current_password?.[0] || fieldErrors.old_password?.[0]
  const newPwError = fieldErrors.password?.[0]
  const confirmPwError = fieldErrors.password_confirmation?.[0]

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <Toast message={toastMsg} type="success" onDismiss={() => setToastMsg(null)} />

      <PageHeader
        title="Ganti Kata Sandi"
        description={
          currentUser
            ? `Perbarui kata sandi untuk akun @${currentUser.username}.`
            : 'Perbarui kata sandi akun pengurus Anda.'
        }
      />

      {isForced && (
        <div
          className="p-4 rounded-[var(--radius-lg)] bg-[var(--warning-surface)] border border-[var(--warning-border)] text-[var(--warning-text)] text-sm flex items-start gap-3"
          role="alert"
        >
          <AlertTriangle className="w-5 h-5 text-[var(--warning)] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-medium leading-relaxed">
            Ini sandi sementara. Buat sandi baru Anda sebelum melanjutkan.
          </p>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="w-5 h-5 text-[var(--accent)]" aria-hidden="true" />
            Formulir Pengubahan Kata Sandi
          </CardTitle>
          <CardDescription>
            Pastikan kata sandi baru mudah Anda ingat namun sulit ditebak orang lain.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {generalError && (
            <div
              className="mb-5 p-3.5 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs flex items-start gap-2.5"
              role="alert"
            >
              <AlertTriangle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{generalError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Kata Sandi Saat Ini */}
            <div className="relative">
              <Input
                label="Kata Sandi Saat Ini"
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi saat ini"
                errorMessage={currentPwError}
                className="pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-1 top-[30px] min-w-[44px] min-h-[40px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-[var(--radius-sm)] cursor-pointer"
                aria-label={showCurrent ? 'Sembunyikan kata sandi saat ini' : 'Tampilkan kata sandi saat ini'}
              >
                {showCurrent ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>

            {/* Kata Sandi Baru */}
            <div className="relative">
              <Input
                label="Kata Sandi Baru"
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="Minimal 12 karakter"
                errorMessage={newPwError}
                className="pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-1 top-[30px] min-w-[44px] min-h-[40px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-[var(--radius-sm)] cursor-pointer"
                aria-label={showNew ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
              >
                {showNew ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>

            {/* Daftar Aturan Kata Sandi */}
            <div className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--bg-base)] border border-[var(--border-hairline)] space-y-2 text-xs">
              <p className="font-semibold text-[var(--text-main)]">Aturan Kata Sandi Baru:</p>
              <ul className="space-y-1.5">
                <li className="flex items-center gap-2">
                  {hasMinLength ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--text-faint)] shrink-0" aria-hidden="true" />
                  )}
                  <span className={hasMinLength ? 'text-[var(--success-text)]' : 'text-[var(--text-muted)]'}>
                    Minimal 12 karakter
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  {newPassword.length > 0 && noUsername ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--text-faint)] shrink-0" aria-hidden="true" />
                  )}
                  <span
                    className={
                      newPassword.length > 0 && !noUsername
                        ? 'text-[var(--danger)]'
                        : newPassword.length > 0 && noUsername
                          ? 'text-[var(--success-text)]'
                          : 'text-[var(--text-muted)]'
                    }
                  >
                    Tidak mengandung username ({currentUser?.username || 'akun Anda'})
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  {newPassword.length > 0 && currentPassword.length > 0 && notSameAsOld ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--text-faint)] shrink-0" aria-hidden="true" />
                  )}
                  <span
                    className={
                      newPassword.length > 0 && currentPassword.length > 0 && !notSameAsOld
                        ? 'text-[var(--danger)]'
                        : newPassword.length > 0 && currentPassword.length > 0 && notSameAsOld
                          ? 'text-[var(--success-text)]'
                          : 'text-[var(--text-muted)]'
                    }
                  >
                    Tidak sama dengan kata sandi saat ini
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  {matchesConfirmation ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4 text-[var(--text-faint)] shrink-0" aria-hidden="true" />
                  )}
                  <span className={matchesConfirmation ? 'text-[var(--success-text)]' : 'text-[var(--text-muted)]'}>
                    Cocok dengan ulangi kata sandi baru
                  </span>
                </li>
              </ul>
            </div>

            {/* Ulangi Kata Sandi Baru */}
            <div className="relative">
              <Input
                label="Ulangi Kata Sandi Baru"
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="Ketik ulang kata sandi baru"
                errorMessage={confirmPwError}
                className="pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-1 top-[30px] min-w-[44px] min-h-[40px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] rounded-[var(--radius-sm)] cursor-pointer"
                aria-label={showConfirm ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
              >
                {showConfirm ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
              </button>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--border-hairline)]">
              {!isForced && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => navigate('/admin')}
                  disabled={isSubmitting}
                >
                  Kembali
                </Button>
              )}
              <Button type="submit" disabled={isSubmitting} className="min-h-[44px]">
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                    Menyimpan...
                  </>
                ) : (
                  'Simpan Kata Sandi Baru'
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
