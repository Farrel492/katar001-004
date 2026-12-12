import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock, AlertTriangle, Loader2 } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  FloatingInput,
} from '@/components/ui'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { loginAdmin, getPublicProfile, ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { getActiveLogoUrl, DEFAULT_LOGO_ALT } from '@/lib/branding'

export default function AdminLoginPage() {
  useDocumentTitle('Masuk Admin', true)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const navigate = useNavigate()
  const [errorMsg, setErrorMsg] = useState('')
  const [shakeKey, setShakeKey] = useState(0)
  const [credError, setCredError] = useState(false)

  useEffect(() => {
    getPublicProfile()
      .then((res) => {
        if (res.data?.logo_url) setLogoUrl(res.data.logo_url)
      })
      .catch(() => { })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setCredError(false)
    setIsLoading(true)

    try {
      const res = await loginAdmin({ username: username.trim(), password })
      if (res.must_change_password) {
        navigate('/admin/ganti-sandi', { replace: true })
      } else {
        navigate('/admin')
      }
    } catch (err: unknown) {
      // Getar + tanda merah pada kedua kolom (pesan tetap generik dari server)
      if (!(err instanceof ApiError && err.status === 429)) setCredError(true)
      setShakeKey((k) => k + 1)
      if (err instanceof Error && err.message) {
        setErrorMsg(err.message)
      } else {
        setErrorMsg('Kredensial tidak valid atau gagal masuk. Silakan coba lagi.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[var(--bg-base)] text-[var(--text-main)] flex items-center justify-center p-4">
      <Container size="narrow">
        <div className="max-w-md mx-auto">
              <div className="text-center mb-8 space-y-3">
                <div className="w-16 h-16 rounded-full overflow-hidden border border-[var(--border-strong)] bg-black mx-auto flex items-center justify-center">
                  <img
                    src={getActiveLogoUrl(logoUrl)}
                    alt={DEFAULT_LOGO_ALT}
                    width={64}
                    height={64}
                    className="w-full h-full object-cover scale-105 rounded-full"
                  />
                </div>
                <h1 className="text-2xl font-extrabold text-[var(--text-main)] tracking-tight">
                  Portal Administrasi Pengurus
                </h1>
                <p className="text-sm text-[var(--text-muted)]">
                  Karang Taruna RT 001 RW 004 &bull; Akses Khusus Internal
                </p>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Masuk ke Akun Admin</CardTitle>
                  <CardDescription>
                    Gunakan akun pengurus yang telah terdaftar.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {errorMsg && (
                    <div
                      className="mb-6 p-4 rounded-[var(--radius-sm)] bg-[var(--danger-surface)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs flex items-start gap-2.5"
                      role="alert"
                    >
                      <AlertTriangle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>{errorMsg}</div>
                    </div>
                  )}

                  <form key={shakeKey} onSubmit={handleSubmit} className={cn('space-y-4', shakeKey > 0 && 'soft-shake')}>
                    <FloatingInput
                      label="Username atau Email"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
                      invalid={credError}
                      required
                    />

                    <FloatingInput
                      label="Kata Sandi"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      invalid={credError}
                      required
                    />

                    <div className="pt-2">
                      <Button type="submit" className="w-full" disabled={isLoading}>
                        {isLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                            Memverifikasi...
                          </>
                        ) : (
                          <>
                            <Lock className="w-4 h-4 mr-2" aria-hidden="true" />
                            Masuk ke Dashboard
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </div>
          </Container>
        </main>
        )
}
