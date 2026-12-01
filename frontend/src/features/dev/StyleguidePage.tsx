import { useState } from 'react'
import {
  TrendingUp,
  DollarSign,
  Activity,
  Layers,
  Sparkles,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Spinner,
  StatCard,
  Textarea,
} from '@/components/ui'
import { formatDate, formatDateTime, formatRupiah } from '@/lib/format'

export default function StyleguidePage() {
  const [currentDate] = useState(() => new Date())
  const [btnLoading, setBtnLoading] = useState(false)
  const [formInput, setFormInput] = useState('')
  const [hasError, setHasError] = useState(false)

  const contrastData = [
    {
      element: 'Teks Utama (--text-main)',
      fg: '#F5F5F0',
      bg: '#0B0B0D (bg-base)',
      ratio: '17.98:1',
      wcag: 'LULUS (AAA)',
      notes: 'Teks normal & heading utama',
    },
    {
      element: 'Teks Sekunder (--text-muted)',
      fg: '#A8A398',
      bg: '#0B0B0D (bg-base)',
      ratio: '7.83:1',
      wcag: 'LULUS (AAA)',
      notes: 'Label, deskripsi, metadata',
    },
    {
      element: 'Teks Sekunder pada Surface',
      fg: '#A8A398',
      bg: '#141417 (bg-surface)',
      ratio: '7.32:1',
      wcag: 'LULUS (AAA)',
      notes: 'Deskripsi dalam kartu & form',
    },
    {
      element: 'Teks Tombol Primer (--primary-text)',
      fg: '#0B0B0D',
      bg: '#EDB717 (Primary Gold)',
      ratio: '10.66:1',
      wcag: 'LULUS (AAA)',
      notes: 'Teks hitam hangat di atas tombol emas',
    },
    {
      element: 'Tautan & Aksen Emas (--accent)',
      fg: '#EDB717',
      bg: '#0B0B0D (bg-base)',
      ratio: '10.66:1',
      wcag: 'LULUS (AAA)',
      notes: 'Link, focus ring, penanda aktif',
    },
    {
      element: 'Merah Logo (--brand-red)',
      fg: '#E13438',
      bg: '#0B0B0D (bg-base)',
      ratio: '4.45:1',
      wcag: 'AA Large / UI',
      notes: 'Hanya aksen merek kecil, dilarang untuk teks kecil/error',
    },
    {
      element: 'Status Danger Coral (--danger-text)',
      fg: '#F87171',
      bg: '#0B0B0D (bg-base)',
      ratio: '7.11:1',
      wcag: 'LULUS (AAA)',
      notes: 'Pesan error & teks destruktif',
    },
  ]

  return (
    <div className="py-10 bg-[var(--bg-base)] text-[var(--text-main)] min-h-screen">
      <Container>
        <PageHeader
          title="Design System & Styleguide"
          description="Panduan token visual, rasio kontras WCAG AA, dan pengujian komponen UI untuk Website Karang Taruna RT 001 RW 004."
          badge={<Badge variant="preview">Mode Pengembang (DEV)</Badge>}
        />

        {/* 1. PALET WARNA & RASIO KONTRAS */}
        <section className="mb-14">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-white">
            <Sparkles className="w-5 h-5 text-[var(--accent)]" /> 1. Palet Warna & Rasio Kontras (WCAG AA/AAA)
          </h2>
          <Card>
            <CardHeader>
              <CardTitle>Tabel Verifikasi Rasio Kontras Aksesibilitas</CardTitle>
              <CardDescription>
                Standar WCAG 2.1 AA mensyaratkan rasio minimal 4.5:1 untuk teks normal dan 3.0:1 untuk teks besar/komponen UI.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                      <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                        <th className="py-3 px-4">Elemen / Peruntukan</th>
                        <th className="py-3 px-4">Foreground (Teks)</th>
                        <th className="py-3 px-4">Background (Latar)</th>
                        <th className="py-3 px-4">Rasio Kontras</th>
                        <th className="py-3 px-4">Status WCAG</th>
                        <th className="py-3 px-4">Catatan</th>
                      </tr>
                  </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)] font-sans tabular-nums text-xs sm:text-sm">
                      {contrastData.map((row) => (
                          <tr key={row.element} className="hover:bg-[var(--bg-elevated)]/40">
                            <td className="py-3 px-4 font-sans font-medium text-[var(--text-main)]">{row.element}</td>
                            <td className="py-3 px-4 text-[var(--accent)]">{row.fg}</td>
                            <td className="py-3 px-4 text-[var(--text-muted)]">{row.bg}</td>
                            <td className="py-3 px-4 font-bold text-emerald-400 tabular-nums">{row.ratio}</td>
                            <td className="py-3 px-4">
                              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-950/60 text-emerald-300 border border-emerald-800">
                                {row.wcag}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-sans text-xs text-[var(--text-muted)]">{row.notes}</td>
                          </tr>
                    ))}
                        </tbody>
                </table>
                  </div>
                </CardContent>
              </Card>
            </section>

            {/* 2. TIPOGRAFI & PEMFORMATAN */}
            <section className="mb-14">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-white">
                <Layers className="w-5 h-5 text-[var(--accent)]" /> 2. Tipografi & Utilitas Format (Plus Jakarta Sans)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Hierarki Heading & Teks</CardTitle>
                    <CardDescription>Skala font responsif (publik 17-18px, admin 15-16px)</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <span className="text-xs text-[var(--text-muted)] block">Heading 1 (h1)</span>
                      <h1 className="text-3xl font-extrabold text-white">Karang Taruna RT 001</h1>
                    </div>
                    <div>
                      <span className="text-xs text-[var(--text-muted)] block">Heading 2 (h2)</span>
                      <h2 className="text-2xl font-bold text-white">Transparansi Keuangan Warga</h2>
                    </div>
                    <div>
                      <span className="text-xs text-[var(--text-muted)] block">Heading 3 (h3)</span>
                      <h3 className="text-xl font-semibold text-white">Agenda Kegiatan Mendatang</h3>
                    </div>
                    <div>
                      <span className="text-xs text-[var(--text-muted)] block">Teks Dasar Publik (18px)</span>
                      <p className="text-[18px] text-[var(--text-main)] leading-relaxed">
                        Website informasi resmi untuk mendukung komunikasi antara pengurus dan warga lingkungan.
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-[var(--text-muted)] block">Teks Muted & Faint</span>
                      <p className="text-sm text-[var(--text-muted)]">Label deskripsi informasi (text-muted)</p>
                      <p className="text-xs text-[var(--text-faint)]">Catatan kaki dekoratif (text-faint)</p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Pengujian Format Indonesia (format.ts)</CardTitle>
                    <CardDescription>Nominal uang integer Rupiah & tanggal zona waktu Jakarta</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 font-sans tabular-nums text-sm">
                      <div className="p-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)]">
                        <span className="text-xs text-[var(--text-muted)] block font-sans">formatRupiah(1250000):</span>
                        <span className="text-emerald-400 font-bold tabular-nums text-lg">
                          {formatRupiah(1250000)}
                        </span>
                      </div>
                        <div className="p-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)]">
                          <span className="text-xs text-[var(--text-muted)] block font-sans">formatRupiah(0) & formatRupiah(null):</span>
                            <span className="text-[var(--accent)] font-bold tabular-nums">
                              {formatRupiah(0)} &bull; {formatRupiah(null)}
                            </span>
                        </div>
                          <div className="p-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)]">
                            <span className="text-xs text-[var(--text-muted)] block font-sans">formatDate(currentDate):</span>
                            <span className="text-[var(--text-main)] font-sans">
                              {formatDate(currentDate)}
                            </span>
                          </div>
                            <div className="p-3 rounded-xl bg-[var(--bg-base)] border border-[var(--border-hairline)]">
                              <span className="text-xs text-[var(--text-muted)] block font-sans">formatDateTime('2026-11-23T12:00:00Z'):</span>
                              <span className="text-[var(--text-main)] font-sans">
                                {formatDateTime('2026-11-23T12:00:00Z')}
                              </span>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    </section>

                    {/* 3. TOMBOL & BADGE */}
                    <section className="mb-14">
                      <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-white">
                        <Activity className="w-5 h-5 text-[var(--accent)]" /> 3. Komponen Tombol & Badge
                      </h2>
                      <Card>
                        <CardHeader>
                          <CardTitle>Varian Tombol (Target Sentuh Min. 44px)</CardTitle>
                          <CardDescription>Varian warna, ukuran, dan state loading/disabled</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                          <div className="flex flex-wrap items-center gap-4">
                            <Button variant="primary">Tombol Primary</Button>
                            <Button variant="secondary">Tombol Secondary</Button>
                            <Button variant="ghost">Tombol Ghost</Button>
                            <Button variant="danger">Tombol Danger</Button>
                          </div>

                            <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-[var(--border-hairline)]">
                              <Button size="sm">Ukuran Kecil (sm)</Button>
                              <Button size="md">Ukuran Sedang (md)</Button>
                              <Button size="lg">Ukuran Besar (lg)</Button>
                            </div>

                              <div className="flex flex-wrap items-center gap-4 pt-4 border-t border-[var(--border-hairline)]">
                                <Button
                                  isLoading={btnLoading}
                                  onClick={() => {
                                    setBtnLoading(true)
                                    setTimeout(() => setBtnLoading(false), 2000)
                                  }}
                                >
                                  {btnLoading ? 'Memproses...' : 'Klik State Loading'}
                                </Button>
                                <Button disabled>Tombol Nonaktif (Disabled)</Button>
                                <Button variant="secondary" to="/">
                                  Render sebagai Link ke Beranda
                                </Button>
                              </div>

                                <div className="pt-4 border-t border-[var(--border-hairline)]">
                                  <span className="text-sm font-semibold text-[var(--text-muted)] block mb-3">
                                    Badge Status Konten & Sistem:
                                  </span>
                                  <div className="flex flex-wrap items-center gap-3">
                                    <Badge variant="draft">Draft (Netral)</Badge>
                                    <Badge variant="preview">Preview (Emas)</Badge>
                                    <Badge variant="published">Published (Sukses)</Badge>
                                    <Badge variant="info">Info (Aksen Emas)</Badge>
                                    <Badge variant="warning">Warning (Peringatan)</Badge>
                                    <Badge variant="danger">Danger (Bahaya)</Badge>
                                    <Badge variant="brand">Brand (Merah Logo)</Badge>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          </section>

                          {/* 4. STAT CARD & CARD VARIANTS */}
                          <section className="mb-14">
                            <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-white">
                              <DollarSign className="w-5 h-5 text-[var(--accent)]" /> 4. StatCard & Card (Angka Tabular)
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                              <StatCard
                                title="Saldo Kas RT 001"
                                value={formatRupiah(14250000)}
                                description="Posisi kas per bulan ini"
                                icon={<DollarSign className="w-5 h-5" />}
                                trend={{ label: '+12% bulan ini', isPositive: true }}
                                featured
                              />
                              <StatCard
                                title="Kas Karang Taruna"
                                value={formatRupiah(4850000)}
                                description="Buku kas terpisah"
                                icon={<TrendingUp className="w-5 h-5" />}
                                trend={{ label: 'Stabil', isPositive: true }}
                              />
                              <StatCard
                                title="Total Aspirasi Warga"
                                value="38"
                                description="12 menunggu moderasi"
                                icon={<Activity className="w-5 h-5" />}
                              />
                            </div>
                          </section>

                          {/* 5. FORM CONTROLS */}
                          <section className="mb-14">
                            <h2 className="text-xl font-bold mb-4 text-white">5. Komponen Form (Aksesibel ARIA)</h2>
                            <Card>
                              <CardHeader>
                                <CardTitle>Input, Textarea, dan Select</CardTitle>
                                <CardDescription>
                                  Label terhubung `htmlFor`, helper text & pesan error terhubung via `aria-describedby` dan `aria-invalid`.
                                </CardDescription>
                              </CardHeader>
                              <CardContent className="space-y-6 max-w-xl">
                                <Input
                                  label="Nama Lengkap Warga"
                                  placeholder="Contoh: Budi Santoso"
                                  helperText="Nama bersifat opsional jika ingin anonim"
                                  value={formInput}
                                  onChange={(e) => setFormInput(e.target.value)}
                                />

                                <Input
                                  label="Uji State Error Validasi"
                                  placeholder="Ketik sesuatu..."
                                  errorMessage={hasError ? 'Bidang ini wajib diisi dengan benar!' : undefined}
                                  helperText="Klik tombol di bawah untuk menyalakan/mematikan error"
                                />
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setHasError((prev) => !prev)}
                                >
                                  {hasError ? 'Hapus Pesan Error' : 'Tampilkan Pesan Error'}
                                </Button>

                                <Select
                                  label="Pilih Jenis Kas"
                                  options={[
                                    { value: 'rt', label: 'Kas RT 001' },
                                    { value: 'katar', label: 'Kas Karang Taruna' },
                                  ]}
                                  helperText="Pilih buku kas yang ingin Anda lihat"
                                />

                                <Textarea
                                  label="Isi Saran atau Aspirasi"
                                  placeholder="Tuliskan ide atau saran Anda untuk kemajuan RT 001..."
                                  helperText="Maksimal 500 karakter"
                                />
                              </CardContent>
                            </Card>
                          </section>

                          {/* 6. STATES: SKELETON, SPINNER, EMPTY STATE, ERROR STATE */}
                          <section className="mb-14">
                            <h2 className="text-xl font-bold mb-4 text-white">6. Feedback States & Loading</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <Card>
                                <CardHeader>
                                  <CardTitle>Skeleton & Spinner</CardTitle>
                                  <CardDescription>Indikator proses memuat konten</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                  <div className="flex items-center gap-4">
                                    <Spinner size="sm" />
                                    <Spinner size="md" />
                                    <Spinner size="lg" />
                                    <span className="text-sm text-[var(--text-muted)]">Accessible Spinners</span>
                                  </div>
                                    <div className="space-y-2 pt-4 border-t border-[var(--border-hairline)]">
                                      <Skeleton className="h-6 w-3/4" />
                                      <Skeleton className="h-4 w-full" />
                                      <Skeleton className="h-4 w-5/6" />
                                    </div>
                                </CardContent>
                              </Card>

                              <div className="space-y-6">
                                <EmptyState
                                  title="Belum Ada Dokumentasi"
                                  description="Foto kegiatan yang dipublikasikan akan tampil di bagian ini."
                                  action={<Button size="sm" variant="secondary">Muat Ulang</Button>}
                                />
                                <ErrorState
                                  title="Gagal Memuat Laporan"
                                  message="Terjadi gangguan saat menghubungkan ke server. Silakan coba kembali beberapa saat lagi."
                                  onRetry={() => alert('Fungsi retry dipicu!')}
                                />
                              </div>
                            </div>
                          </section>
                        </Container>
                      </div>
                      )
}
