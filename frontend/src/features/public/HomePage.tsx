import { useEffect, useState, useCallback, type ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Calendar, MapPin, ArrowRight, Image as ImageIcon, MessageSquare, Clock, Wallet, Images, CalendarDays } from 'lucide-react'
import {
  Button,
  Card,
  CardContent,
  Badge,
  Container,
  Skeleton,
  ErrorState,
  Reveal,
  CountUp,
  CartoonStage,
} from '@/components/ui'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  getPublicEvents,
  getPublicFinanceStatus,
  getPublicFinanceSummary,
  getPublicAlbums,
  type EventData,
  type FinancePublicMode,
  type FinanceSummaryData,
  type AlbumData,
} from '@/lib/api'
import { formatDate, formatRupiah } from '@/lib/format'
import { getActiveLogoUrl, DEFAULT_LOGO_ALT } from '@/lib/branding'
import type { PublicOutletContext } from '@/app/layouts/PublicLayout'

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

function formatEventTime(dateInput: string): string {
  try {
    const d = new Date(dateInput)
    if (Number.isNaN(d.getTime())) return ''
    const time = new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
      hour12: false,
    })
      .format(d)
      .replace(':', '.')
    return `${time} WIB`
  } catch {
    return ''
  }
}

function getCurrentJakartaMonthYear(): { month: number; year: number } {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('en-US', {
    month: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).formatToParts(now)
  const month = Number(parts.find((p) => p.type === 'month')?.value || now.getMonth() + 1)
  const year = Number(parts.find((p) => p.type === 'year')?.value || now.getFullYear())
  return { month, year }
}


function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-red)]" aria-hidden="true" />
      {children}
    </span>
  )
}

function useCountdown(target: string | undefined) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!target) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [target])
  if (!target) return null
  const diff = new Date(target).getTime() - now
  if (Number.isNaN(diff)) return null
  if (diff <= 0) return { started: true, d: 0, h: 0, m: 0, s: 0 }
  return {
    started: false,
    d: Math.floor(diff / 86400000),
    h: Math.floor((diff / 3600000) % 24),
    m: Math.floor((diff / 60000) % 60),
    s: Math.floor((diff / 1000) % 60),
  }
}

export default function HomePage() {
  useDocumentTitle('Beranda')
  const outletCtx = useOutletContext<PublicOutletContext | null>()
  const profile = outletCtx?.profile ?? null

  const { month: currentMonth, year: currentYear } = getCurrentJakartaMonthYear()

  // Agenda Terdekat
  const [events, setEvents] = useState<EventData[]>([])
  const [eventsLoading, setEventsLoading] = useState(true)
  const [eventsError, setEventsError] = useState<string | null>(null)
  const [eventsTotal, setEventsTotal] = useState<number | null>(null)
  const [albumsTotal, setAlbumsTotal] = useState<number | null>(null)

  // Kas Terbuka
  const [financeMode, setFinanceMode] = useState<FinancePublicMode | null>(null)
  const [financeUnlocked, setFinanceUnlocked] = useState(false)
  const [finance, setFinance] = useState<FinanceSummaryData | null>(null)
  const [financeLoading, setFinanceLoading] = useState(true)
  const [financeError, setFinanceError] = useState<string | null>(null)

  // Dokumentasi Terbaru
  const [albums, setAlbums] = useState<AlbumData[]>([])
  const [albumsLoading, setAlbumsLoading] = useState(true)

  const loadEvents = useCallback(async () => {
    try {
      setEventsLoading(true)
      setEventsError(null)
      const res = await getPublicEvents({ scope: 'upcoming', page: 1 })
      setEvents((res.data || []).slice(0, 3))
      setEventsTotal(typeof res.total === 'number' ? res.total : (res.data || []).length)
    } catch {
      setEventsError('Agenda terdekat belum dapat dimuat saat ini.')
    } finally {
      setEventsLoading(false)
    }
  }, [])

  const loadFinance = useCallback(async () => {
    try {
      setFinanceLoading(true)
      setFinanceError(null)
      const status = await getPublicFinanceStatus()
      setFinanceMode(status.mode)
      setFinanceUnlocked(status.unlocked)

      if (status.mode === 'open' || status.unlocked) {
        const res = await getPublicFinanceSummary(currentYear)
        setFinance(res)
      } else {
        setFinance(null)
      }
    } catch {
      setFinanceError('Ringkasan kas belum dapat dimuat saat ini.')
    } finally {
      setFinanceLoading(false)
    }
  }, [currentYear])

  const loadAlbums = useCallback(async () => {
    try {
      setAlbumsLoading(true)
      const res = await getPublicAlbums(1)
      setAlbums((res.data || []).slice(0, 8))
      setAlbumsTotal(typeof res.total === 'number' ? res.total : (res.data || []).length)
    } catch {
      // Sembunyikan bagian dokumentasi jika gagal atau kosong
      setAlbums([])
    } finally {
      setAlbumsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadEvents()
    loadFinance()
    loadAlbums()
  }, [loadEvents, loadFinance, loadAlbums])

  const orgName = profile?.name || 'Karang Taruna RT 001 RW 004'
  const regionText =
    profile?.region_label ?? 'RT 001 RW 004, Kel. Jatibening Baru, Kec. Pondok Gede, Bekasi'

  const currentMonthSummary = finance?.monthly?.find((m) => m.month === currentMonth)

  const shortName = profile?.short_name || 'Karang Taruna'
  const regionShort = regionText.split(',')[0]
  const nextEvent = [...events].sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())[0]
  const countdown = useCountdown(nextEvent?.starts_at)
  const showSaldo = (financeMode === 'open' || financeUnlocked) && finance

  const stats = [
    eventsTotal !== null && { key: 'ag', icon: CalendarDays, label: 'Agenda mendatang', node: <CountUp value={eventsTotal} /> },
    albumsTotal !== null && { key: 'al', icon: Images, label: 'Album dokumentasi', node: <CountUp value={albumsTotal} /> },
    showSaldo && { key: 'kas', icon: Wallet, label: 'Saldo kas', node: <CountUp value={finance!.balance} format={(n) => formatRupiah(n)} /> },
  ].filter(Boolean) as { key: string; icon: typeof Wallet; label: string; node: ReactNode }[]

  const marqueeAlbums = albums.length > 0 ? [...albums, ...albums] : []

  return (
    <div className="space-y-16 sm:space-y-24 pb-8">
      {/* 1. HERO */}
      <section className="relative overflow-hidden border-b border-[var(--border-hairline)] py-14 sm:py-20 lg:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 h-[420px] w-[420px] rounded-full bg-[var(--gold-bright)] opacity-20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-20 h-[320px] w-[320px] rounded-full bg-[var(--brand-red)] opacity-[0.07] blur-3xl" />
        <Container>
          <div className="relative grid lg:grid-cols-[1.15fr_1fr] items-center gap-12 lg:gap-8">
            <div className="space-y-6 order-2 lg:order-1">
              <Reveal><SectionLabel>{regionText}</SectionLabel></Reveal>
              <Reveal index={1}>
                <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.05] text-[var(--text-main)]">
                  {shortName}
                  <br />
                  <span className="grad-word">{regionShort}</span>
                </h1>
              </Reveal>
              <Reveal index={2}>
                <p className="text-[17px] sm:text-lg text-[var(--text-muted)] leading-[1.7] max-w-[56ch]">
                  Pusat informasi resmi {orgName}: agenda kegiatan, dokumentasi, laporan kas terbuka, dan saluran aspirasi warga, tanpa perlu masuk akun.
                </p>
              </Reveal>
              <Reveal index={3} className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" variant="primary" to="/agenda">
                  Lihat Agenda
                  <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
                </Button>
                <Button size="lg" variant="secondary" to="/aspirasi">
                  Kirim Aspirasi
                </Button>
              </Reveal>
            </div>

            <div className="relative order-1 lg:order-2 flex justify-center">
              <div className="logo-ring h-[150px] w-[150px] sm:h-[210px] sm:w-[210px] lg:h-[260px] lg:w-[260px] rounded-full">
                <div className="h-full w-full rounded-full bg-black border-4 border-[var(--bg-surface)] shadow-[0_20px_50px_-20px_rgba(138,90,0,0.6)] overflow-hidden flex items-center justify-center">
                  <img
                    src={getActiveLogoUrl(profile?.logo_url)}
                    alt={DEFAULT_LOGO_ALT}
                    width={260}
                    height={260}
                    className="w-full h-full object-cover scale-125 rounded-full"
                  />
                </div>
              </div>

              {stats[0] && (
                <div className="float-y hidden sm:flex absolute left-0 lg:-left-4 top-2 items-center gap-3 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-4 py-3 shadow-[var(--shadow-minimal)]">
                  {(() => { const I = stats[0].icon; return <I className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" /> })()}
                  <div className="leading-tight">
                    <div className="text-xl font-extrabold text-[var(--text-main)] tabular-nums">{stats[0].node}</div>
                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">{stats[0].label}</div>
                  </div>
                </div>
              )}
              {stats[1] && (
                <div className="float-y hidden sm:flex absolute right-0 lg:-right-2 bottom-4 items-center gap-3 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-4 py-3 shadow-[var(--shadow-minimal)]" style={{ animationDelay: '1.4s' }}>
                  {(() => { const I = stats[1].icon; return <I className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" /> })()}
                  <div className="leading-tight">
                    <div className="text-xl font-extrabold text-[var(--text-main)] tabular-nums">{stats[1].node}</div>
                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">{stats[1].label}</div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Statistik di ponsel */}
          {stats.length > 0 && (
            <div className="sm:hidden mt-10 grid grid-cols-2 gap-3">
              {stats.map((st, i) => (
                <Reveal key={st.key} index={i} className="rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-4 py-3 shadow-[var(--shadow-minimal)]">
                  <div className="flex items-center gap-2 text-[var(--accent)]"><st.icon className="h-4 w-4" aria-hidden="true" /><span className="text-[11px] font-semibold text-[var(--text-muted)]">{st.label}</span></div>
                  <div className="mt-1 text-lg font-extrabold text-[var(--text-main)] tabular-nums">{st.node}</div>
                </Reveal>
              ))}
            </div>
          )}
        </Container>
      </section>

      {/* 2. HITUNG MUNDUR AGENDA TERDEKAT */}
      {nextEvent && countdown && (
        <Reveal as="section" aria-label="Hitung mundur agenda terdekat">
          <Container>
            <Link
              to={`/agenda/${nextEvent.slug}`}
              className="lift group block rounded-[var(--radius-lg)] bg-gradient-to-br from-[#F7D45A] via-[#EDB717] to-[#E8A511] text-[var(--primary-text)] p-6 sm:p-8 border border-[#D9A612]"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    {countdown.started ? 'Sedang berlangsung' : 'Agenda berikutnya'}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">{nextEvent.title}</h2>
                  <p className="text-sm font-medium opacity-90 tabular-nums">
                    {formatDate(nextEvent.starts_at)}
                    {formatEventTime(nextEvent.starts_at) ? ` • ${formatEventTime(nextEvent.starts_at)}` : ''}
                    {nextEvent.location ? ` • ${nextEvent.location}` : ''}
                  </p>
                </div>
                {!countdown.started && (
                  <div className="grid grid-cols-4 gap-2 sm:gap-3 shrink-0" role="timer" aria-label={`${countdown.d} hari ${countdown.h} jam lagi`}>
                    {([['Hari', countdown.d], ['Jam', countdown.h], ['Menit', countdown.m], ['Detik', countdown.s]] as const).map(([lbl, val]) => (
                      <div key={lbl} className="rounded-[var(--radius-sm)] bg-white/70 px-3 py-2 sm:px-4 sm:py-3 text-center min-w-[58px]">
                        <div className="text-2xl sm:text-3xl font-extrabold tabular-nums leading-none">{String(val).padStart(2, '0')}</div>
                        <div className="mt-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">{lbl}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Link>
          </Container>
        </Reveal>
      )}

      {/* 3. AGENDA TERDEKAT */}
      <section aria-labelledby="heading-agenda">
        <Container>
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="space-y-3">
              <SectionLabel>Agenda</SectionLabel>
              <h2 id="heading-agenda" className="text-3xl sm:text-4xl font-extrabold text-[var(--text-main)] tracking-tight">
                Kegiatan <span className="grad-word">terdekat</span>
              </h2>
              <p className="text-sm sm:text-base text-[var(--text-muted)]">Jadwal kegiatan warga yang akan datang.</p>
            </div>
            <Link to="/agenda" className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[var(--accent)] hover:underline self-start sm:self-auto">
              Semua agenda <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </Reveal>

          {eventsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="p-6 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ))}
            </div>
          ) : eventsError ? (
            <ErrorState message={eventsError} onRetry={loadEvents} />
          ) : events.length === 0 ? (
            <div className="p-6 sm:p-8 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              <p className="text-base text-[var(--text-muted)]">Belum ada agenda terjadwal.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {events.map((ev, i) => (
                <Reveal key={ev.id} index={i}>
                  <Link to={`/agenda/${ev.slug}`} className="group block h-full rounded-[var(--radius-lg)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
                    <Card className="lift h-full">
                      <CardContent className="p-6 flex flex-col justify-between h-full space-y-4">
                        <div className="space-y-3">
                          <Badge variant="info">{ev.category}</Badge>
                          <h3 className="text-lg font-bold text-[var(--text-main)] group-hover:text-[var(--accent)] transition-colors duration-150 leading-snug">{ev.title}</h3>
                          <p className="text-sm text-[var(--text-muted)] line-clamp-2 leading-relaxed">{ev.summary}</p>
                        </div>
                        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-1.5 text-xs sm:text-sm text-[var(--text-muted)]">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
                            <span className="tabular-nums">
                              {formatDate(ev.starts_at)}
                              {formatEventTime(ev.starts_at) ? ` • ${formatEventTime(ev.starts_at)}` : ''}
                            </span>
                          </div>
                          {ev.location && (
                            <div className="flex items-center gap-2">
                              <MapPin className="w-4 h-4 text-[var(--text-faint)] shrink-0" aria-hidden="true" />
                              <span className="truncate">{ev.location}</span>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
        </Container>
      </section>

      {/* 4. KAS TERBUKA */}
      {(financeLoading || financeError || financeMode === 'open' || financeUnlocked || financeMode === 'code') && (
        <section aria-labelledby="heading-kas">
          <Container>
            <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div className="space-y-3">
                <SectionLabel>Transparansi</SectionLabel>
                <h2 id="heading-kas" className="text-3xl sm:text-4xl font-extrabold text-[var(--text-main)] tracking-tight">
                  Kas <span className="grad-word">terbuka</span>
                </h2>
                <p className="text-sm sm:text-base text-[var(--text-muted)]">Ringkasan kas resmi yang telah diterbitkan untuk warga.</p>
              </div>
              <Link to="/keuangan" className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[var(--accent)] hover:underline self-start sm:self-auto">
                Lihat rincian keuangan <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </Reveal>

            {financeLoading ? (
              <div className="p-6 sm:p-8 rounded-[var(--radius-lg)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] grid grid-cols-1 md:grid-cols-3 gap-6">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : financeError ? (
              <ErrorState message={financeError} onRetry={loadFinance} />
            ) : financeMode === 'code' && !financeUnlocked ? (
              <Reveal>
                <Card>
                  <CardContent className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-[60ch]">
                      <p className="text-base font-semibold text-[var(--text-main)]">Ringkasan kas memerlukan kode akses warga.</p>
                      <p className="text-sm text-[var(--text-muted)]">Masukkan kode warga di halaman Keuangan untuk melihat saldo dan rincian transaksi kas.</p>
                    </div>
                    <Button variant="secondary" to="/keuangan" className="shrink-0">
                      Masukkan Kode Warga <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
                    </Button>
                  </CardContent>
                </Card>
              </Reveal>
            ) : (
              <Reveal>
                <Card featured className="lift">
                  <CardContent className="p-6 sm:p-8">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
                      <div className="space-y-1">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] block">Saldo Saat Ini</span>
                        <span className="text-3xl sm:text-4xl font-extrabold text-[var(--accent)] tabular-nums block">
                          <CountUp value={finance?.balance ?? 0} format={(n) => formatRupiah(n)} />
                        </span>
                        <span className="text-xs text-[var(--text-muted)] block leading-relaxed">
                          Saldo awal ditambah semua pemasukan dikurangi semua pengeluaran yang sudah diterbitkan.
                        </span>
                        <span className="text-xs text-[var(--text-faint)] block">
                          {finance?.last_published_at ? `Data per ${formatDate(finance.last_published_at)}` : 'Belum ada transaksi terbit.'}
                        </span>
                      </div>
                      <div className="space-y-1 md:border-l md:border-[var(--border-hairline)] md:pl-8">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
                          Pemasukan ({MONTH_NAMES[currentMonth - 1]} {currentYear})
                        </span>
                        <span className="text-xl sm:text-2xl font-bold text-[var(--success-text)] tabular-nums block">
                          + <CountUp value={currentMonthSummary?.income ?? 0} format={(n) => formatRupiah(n)} />
                        </span>
                        <span className="text-xs text-[var(--text-faint)] block">Transaksi terbit bulan berjalan</span>
                      </div>
                      <div className="space-y-1 md:border-l md:border-[var(--border-hairline)] md:pl-8">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
                          Pengeluaran ({MONTH_NAMES[currentMonth - 1]} {currentYear})
                        </span>
                        <span className="text-xl sm:text-2xl font-bold text-[var(--danger-text)] tabular-nums block">
                          - <CountUp value={currentMonthSummary?.expense ?? 0} format={(n) => formatRupiah(n)} />
                        </span>
                        <span className="text-xs text-[var(--text-faint)] block">Transaksi terbit bulan berjalan</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Reveal>
            )}
          </Container>
        </section>
      )}

      {/* 5. PANGGUNG ILUSTRASI KARTUN */}
      <section aria-labelledby="heading-ilustrasi">
        <Container>
          <Reveal className="mb-8 space-y-3">
            <SectionLabel>Ilustrasi</SectionLabel>
            <h2 id="heading-ilustrasi" className="text-3xl sm:text-4xl font-extrabold text-[var(--text-main)] tracking-tight">
              Semangat <span className="grad-word">gotong royong</span>
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-muted)] max-w-[60ch]">
              Pilih adegan, ganti suasana pagi, sore, atau malam, lalu klik panggungnya.
            </p>
          </Reveal>
          <Reveal>
            <CartoonStage />
          </Reveal>
        </Container>
      </section>

      {/* 5b. DOKUMENTASI (marquee berjalan, berhenti saat disentuh/dihover) */}
      {(albumsLoading || albums.length > 0) && (
        <section aria-labelledby="heading-dokumentasi">
          <Container>
            <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div className="space-y-3">
                <SectionLabel>Dokumentasi</SectionLabel>
                <h2 id="heading-dokumentasi" className="text-3xl sm:text-4xl font-extrabold text-[var(--text-main)] tracking-tight">
                  Momen <span className="grad-word">kebersamaan</span>
                </h2>
                <p className="text-sm sm:text-base text-[var(--text-muted)]">Foto kegiatan lingkungan yang telah diterbitkan.</p>
              </div>
              <Link to="/dokumentasi" className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[var(--accent)] hover:underline self-start sm:self-auto">
                Semua dokumentasi <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </Reveal>
          </Container>

          {albumsLoading ? (
            <Container>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="w-full aspect-[4/3]" />)}
              </div>
            </Container>
          ) : (
            <div className="marquee overflow-hidden py-2" style={{ maskImage: 'linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent)', WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent)' }}>
              <div className="marquee-track">
                {marqueeAlbums.map((album, i) => (
                  <Link
                    key={`${album.id}-${i}`}
                    to={`/dokumentasi/${album.slug}`}
                    aria-hidden={i >= albums.length ? true : undefined}
                    tabIndex={i >= albums.length ? -1 : undefined}
                    className="lift group relative block w-[260px] sm:w-[320px] shrink-0 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                  >
                    <div className="aspect-[4/3] w-full bg-[var(--bg-elevated)] flex items-center justify-center overflow-hidden">
                      {album.cover_url ? (
                        <img src={album.cover_url} alt={i >= albums.length ? '' : `Sampul ${album.title}`} width={320} height={240} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      ) : (
                        <ImageIcon className="w-8 h-8 text-[var(--text-faint)]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="p-4 space-y-1">
                      <h3 className="text-base font-bold text-[var(--text-main)] line-clamp-1">{album.title}</h3>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {album.taken_at ? formatDate(album.taken_at) : 'Dokumentasi kegiatan'} &bull; {album.photos_count} foto
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 6. AJAKAN ASPIRASI */}
      <Reveal as="section" aria-labelledby="heading-aspirasi">
        <Container>
          <div className="relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-surface)]">
            <div className="ribbon absolute inset-x-0 top-0" aria-hidden="true" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -bottom-16 h-56 w-56 rounded-full bg-[var(--gold-bright)] opacity-25 blur-2xl" />
            <div className="relative p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-3 max-w-[62ch]">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  <span>Saluran Aspirasi Warga</span>
                </div>
                <h2 id="heading-aspirasi" className="text-2xl sm:text-3xl font-extrabold text-[var(--text-main)] tracking-tight">
                  Punya saran atau usulan untuk <span className="grad-word">lingkungan</span>?
                </h2>
                <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed">
                  Kirimkan masukan langsung tanpa perlu masuk akun, dan nama maupun kontak boleh dikosongkan. Setelah mengirim, simpan kode pelacakan yang muncul untuk memantau tanggapan pengurus kapan saja.
                </p>
              </div>
              <div className="shrink-0">
                <Button variant="primary" size="lg" to="/aspirasi">
                  Kirim Aspirasi <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </Reveal>
    </div>
  )
}
