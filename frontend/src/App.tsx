import { useQuery } from '@tanstack/react-query'
import { getSystemHealth } from '@/lib/api'

export default function App() {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['system-health'],
    queryFn: getSystemHealth,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  return (
    <main className="min-h-screen bg-[var(--bg-base)] text-[var(--text-main)] flex items-center justify-center p-4 antialiased">
      <div className="w-full max-w-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-xl shadow-2xl p-6 sm:p-8">
        {/* Header */}
        <div className="border-b border-[var(--border-hairline)] pb-4 mb-6">
          <div className="flex items-center justify-between">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-main)]">
                Status Sistem
              </h1>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--warning-surface)] text-[var(--accent)] border border-[var(--warning-border)]">
                  Fondasi Awal
                </span>
              </div>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Website Karang Taruna RT 001 RW 004 &bull; Uji Koneksi Frontend &rarr; API &rarr; Database
                </p>
              </div>

              {/* State: Loading */}
              {isLoading && (
                <div className="flex flex-col items-center justify-center py-12 text-center space-y-4">
                  <div className="w-10 h-10 border-4 border-[var(--border-strong)] border-t-[var(--primary)] rounded-full animate-spin" />
                  <p className="text-sm text-[var(--text-muted)]">Menghubungi server dan memeriksa status database...</p>
                </div>
              )}

              {/* State: Error */}
              {!isLoading && isError && (
                  <div className="rounded-lg bg-[var(--danger-surface)] border border-[var(--danger-border)] p-5 mb-6 text-[var(--text-main)]">
                    <div className="flex items-start space-x-3">
                      <span className="text-xl text-[var(--danger)]">&bull;</span>
                      <div>
                        <h3 className="font-semibold text-[var(--danger-text)]">Koneksi Terganggu</h3>
                        <p className="text-sm text-[var(--danger-text)] mt-1">
                          {error instanceof Error
                            ? error.message
                            : 'Tidak dapat terhubung ke server backend atau database. Pastikan server Laravel dan Laragon aktif.'}
                        </p>
                      </div>
                    </div>
                  </div>
              )}

                  {/* State: Success / Data received */}
                  {!isLoading && data && (
                    <div className="space-y-4">
                      {/* Database Warning if degraded */}
                      {data.database === 'gagal' && (
                        <div className="rounded-lg bg-[var(--warning-surface)] border border-[var(--warning-border)] p-4 text-[var(--warning-text)] text-sm">
                          Layanan API aktif, namun database lokal tidak dapat dijangkau.
                        </div>
                      )}

                      {/* Grid items */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* API Status */}
                            <div className="bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-lg p-4">
                              <span className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                                Status API Backend
                              </span>
                              <div className="flex items-center space-x-2 mt-2">
                                <span
                                  className={`w-3 h-3 rounded-full ${data.status === 'ok' ? 'bg-[var(--success)] animate-pulse' : 'bg-[var(--warning)]'
                                    }`}
                                />
                                  <span className="text-base font-semibold text-[var(--text-main)] capitalize">
                                    {data.status === 'ok' ? 'Terhubung (OK)' : data.status}
                                  </span>
                              </div>
                            </div>

                            {/* Database Status */}
                                <div className="bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-lg p-4">
                                  <span className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                                    Koneksi Database (MySQL)
                                  </span>
                                  <div className="flex items-center space-x-2 mt-2">
                                    <span
                                      className={`w-3 h-3 rounded-full ${data.database === 'ok' ? 'bg-[var(--success)] animate-pulse' : 'bg-[var(--danger)]'
                                        }`}
                                    />
                                      <span className="text-base font-semibold text-[var(--text-main)] capitalize">
                                        {data.database === 'ok' ? 'Terhubung (OK)' : 'Gagal Terhubung'}
                                      </span>
                                  </div>
                                </div>

                                {/* App Name */}
                                    <div className="bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-lg p-4 sm:col-span-2">
                                      <span className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                                        Nama Aplikasi
                                      </span>
                                        <p className="text-sm font-medium text-[var(--text-main)] mt-1">
                                          {data.app_name || '-'}
                                        </p>
                                    </div>

                                    {/* Server Time */}
                                        <div className="bg-[var(--bg-elevated)] border border-[var(--border-hairline)] rounded-lg p-4 sm:col-span-2">
                                          <span className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-semibold">
                                            Waktu Server (Asia/Jakarta)
                                          </span>
                                            <p className="text-sm font-sans tabular-nums text-[var(--accent)] mt-1">
                                              {data.server_time ? new Date(data.server_time).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) : '-'}
                                            </p>
                                        </div>
                                    </div>
                                </div>
              )}

                                {/* Action Button */}
                                    <div className="mt-6 pt-4 border-t border-[var(--border-hairline)] flex items-center justify-between">
                                      <span className="text-xs text-[var(--text-faint)]">
                                        Path: <code className="text-[var(--text-muted)]">/api/health</code>
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => refetch()}
                                        disabled={isFetching}
                                        className="px-4 py-2 text-xs font-bold rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-text)] transition disabled:opacity-50 cursor-pointer"
                                      >
                                        {isFetching ? 'Memeriksa...' : 'Periksa Ulang'}
                                      </button>
                                    </div>
                                </div>
                              </main>
                              )
}
