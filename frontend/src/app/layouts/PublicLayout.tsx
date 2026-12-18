import { useState, useEffect, useRef } from 'react'
import { X, Menu, MapPin, Phone, Mail } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, ScrollRestoration } from 'react-router-dom'
import { Container, Mascot, WhatsAppIcon, GmailIcon, InstagramIcon, FacebookIcon, YouTubeIcon, BRAND_COLOR } from '@/components/ui'
import { cn } from '@/lib/utils'
import { getPublicProfile, type OrganizationProfileData } from '@/lib/api'
import { getActiveLogoUrl, DEFAULT_LOGO_ALT } from '@/lib/branding'

const NAV_LINKS = [
  { to: '/', label: 'Beranda' },
  { to: '/profil', label: 'Profil' },
  { to: '/agenda', label: 'Agenda' },
  { to: '/dokumentasi', label: 'Dokumentasi' },
  { to: '/keuangan', label: 'Keuangan' },
  { to: '/aspirasi', label: 'Aspirasi' },
]

export interface PublicOutletContext {
  profile: OrganizationProfileData | null
  profileLoading: boolean
}

function formatWhatsappHref(wa: string): string {
  const digits = wa.replace(/[^\d]/g, '')
  if (!digits) return '#'
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits
  return `https://wa.me/${normalized}`
}

function socialHref(value: string, base: string): string {
  const v = value.trim()
  if (/^https?:\/\//i.test(v)) return v
  return `${base}${v.replace(/^@/, '')}`
}

export default function PublicLayout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [profile, setProfile] = useState<OrganizationProfileData | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)

  const menuButtonRef = useRef<HTMLButtonElement | null>(null)
  const mobilePanelRef = useRef<HTMLDivElement | null>(null)
  const location = useLocation()

  // Halaman warga memakai tema terang; admin tetap gelap (atribut dilepas saat layout ini dilepas)
  useEffect(() => {
    document.documentElement.dataset.theme = 'light'
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [])

  useEffect(() => {
    let active = true
    const fetchProfile = () => {
      getPublicProfile()
        .then((res) => {
          if (active) setProfile(res.data)
        })
        .catch(() => {
          // Gunakan fallback identitas default bila API belum tersedia
        })
        .finally(() => {
          if (active) setProfileLoading(false)
        })
    }

    fetchProfile()
    window.addEventListener('focus', fetchProfile)
    return () => {
      active = false
      window.removeEventListener('focus', fetchProfile)
    }
  }, [location.pathname])

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false)
    window.requestAnimationFrame(() => {
      menuButtonRef.current?.focus()
    })
  }

  // Cegah scroll pada body saat menu ponsel terbuka & kelola fokus (focus trap + Esc)
  useEffect(() => {
    if (!isMobileMenuOpen) {
      document.body.style.overflow = ''
      return
    }

    document.body.style.overflow = 'hidden'

    const focusTimer = window.setTimeout(() => {
      const firstLink = mobilePanelRef.current?.querySelector<HTMLElement>('a, button')
      firstLink?.focus()
    }, 20)

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setIsMobileMenuOpen(false)
        window.requestAnimationFrame(() => {
          menuButtonRef.current?.focus()
        })
        return
      }

      if (e.key === 'Tab' && mobilePanelRef.current) {
        const focusables = Array.from(
          mobilePanelRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        )
        if (focusables.length === 0) return

        const first = focusables[0]
        const last = focusables[focusables.length - 1]

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [isMobileMenuOpen])

  const shortName = profile?.short_name || 'Karang Taruna'
  const regionLabel = profile?.region_label || 'RT 001 RW 004'
  const orgName = profile?.name || 'Karang Taruna RT 001 RW 004'
  const address =
    profile?.address || 'Kel. Jatibening Baru, Kec. Pondok Gede, Kota Bekasi'

  const socials = [
    profile?.whatsapp && { key: 'wa', label: 'WhatsApp', href: formatWhatsappHref(profile.whatsapp), Icon: WhatsAppIcon, color: BRAND_COLOR.whatsapp, external: true },
    profile?.email && { key: 'mail', label: 'Email (Gmail)', href: `mailto:${profile.email}`, Icon: GmailIcon, color: BRAND_COLOR.gmail, external: false },
    profile?.instagram && { key: 'ig', label: 'Instagram', href: socialHref(profile.instagram, 'https://instagram.com/'), Icon: InstagramIcon, color: BRAND_COLOR.instagram, external: true },
    profile?.facebook && { key: 'fb', label: 'Facebook', href: socialHref(profile.facebook, 'https://facebook.com/'), Icon: FacebookIcon, color: BRAND_COLOR.facebook, external: true },
    profile?.youtube && { key: 'yt', label: 'YouTube', href: socialHref(profile.youtube, 'https://youtube.com/@'), Icon: YouTubeIcon, color: BRAND_COLOR.youtube, external: true },
  ].filter(Boolean) as { key: string; label: string; href: string; Icon: typeof WhatsAppIcon; color: string; external: boolean }[]

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-base)] text-[var(--text-main)] text-[17px] leading-[1.65]">
      <ScrollRestoration />
      {/* Skip Link Aksesibilitas */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2.5 focus:min-h-[44px] focus:inline-flex focus:items-center focus:bg-[var(--primary)] focus:text-[var(--primary-text)] focus:font-semibold focus:rounded-[var(--radius-sm)] focus:outline-2 focus:outline-[var(--accent)]"
      >
        Lewati ke konten
      </a>

      {/* Bilah info atas (hanya data nyata dari profil) */}
      <div className="hidden md:block bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
        <Container>
          <div className="flex items-center justify-between h-9 gap-6">
            <span className="inline-flex items-center gap-1.5 truncate">
              <MapPin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
              <span className="truncate">{address}</span>
            </span>
            <span className="inline-flex items-center gap-5 shrink-0">
              {profile?.whatsapp && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                  {profile.whatsapp}
                </span>
              )}
              {profile?.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
                  {profile.email}
                </span>
              )}
            </span>
          </div>
        </Container>
      </div>

      {/* Header Ringkas */}
      <header className="sticky top-0 z-40 w-full bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] shadow-[0_6px_18px_-14px_rgba(92,64,20,0.35)]">
        <Container>
          <div className="flex items-center justify-between h-16 sm:h-18 gap-4">
            {/* Identitas RT / Organisasi */}
            <Link
              to="/"
              className="flex items-center gap-3 min-h-[44px] rounded-[var(--radius-sm)] py-1 pr-2 focus-visible:outline-2 focus-visible:outline-[var(--accent)] min-w-0"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden border border-[var(--border-strong)] bg-black shrink-0 flex items-center justify-center">
                <img
                  src={getActiveLogoUrl(profile?.logo_url)}
                  alt={DEFAULT_LOGO_ALT}
                  width={36}
                  height={36}
                  className="w-full h-full object-cover scale-105 rounded-full"
                />
              </div>
              <span className="flex flex-col min-w-0">
                <span className="font-bold text-sm sm:text-base tracking-tight text-[var(--text-main)] leading-tight truncate">
                  {shortName}
                </span>
                <span className="hidden sm:block text-xs text-[var(--text-muted)] font-medium leading-tight truncate">
                  {regionLabel}
                </span>
              </span>
            </Link>

            {/* Navigasi Desktop */}
            <nav className="hidden md:flex items-center gap-1" aria-label="Navigasi Utama">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'px-3.5 py-2 min-h-[44px] inline-flex items-center rounded-[var(--radius-sm)] text-sm font-medium transition-colors duration-150',
                      'hover:text-[var(--text-main)] hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
                      isActive
                        ? 'text-[var(--accent)] font-semibold bg-[var(--bg-elevated)] border border-[var(--border-hairline)]'
                        : 'text-[var(--text-muted)] border border-transparent',
                    )
                  }
                >
                  {({ isActive }) => (
                    <span aria-current={isActive ? 'page' : undefined}>{link.label}</span>
                  )}
                </NavLink>
              ))}
            </nav>

            {/* Tombol Menu Ponsel (dengan label jelas & target sentuh >= 44px) */}
            <div className="flex items-center md:hidden shrink-0">
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                aria-expanded={isMobileMenuOpen}
                aria-controls="mobile-nav-panel"
                aria-label={isMobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                className="min-h-[44px] px-3 inline-flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] text-sm font-semibold text-[var(--text-main)] hover:border-[var(--text-muted)] cursor-pointer"
              >
                {isMobileMenuOpen ? (
                  <>
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Tutup</span>
                  </>
                ) : (
                  <>
                    <Menu className="w-4 h-4" aria-hidden="true" />
                    <span>Menu</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </Container>
      </header>

      {/* Panel Menu Ponsel (Focus Trapped, Esc to close) */}
      {isMobileMenuOpen && (
        <div
          id="mobile-nav-panel"
          ref={mobilePanelRef}
          className="fixed inset-0 top-16 z-50 md:hidden flex flex-col bg-[var(--bg-base)] border-t border-[var(--border-hairline)]"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi"
        >
          <Container className="py-5 flex-1 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Pilih Halaman
                </span>
                <button
                  type="button"
                  onClick={closeMobileMenu}
                  className="min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-main)]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  Tutup
                </button>
              </div>

              <nav className="flex flex-col space-y-1.5" aria-label="Menu Navigasi Ponsel">
                {NAV_LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to === '/'}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between px-4 py-3 rounded-[var(--radius-sm)] text-base font-medium min-h-[48px] transition-colors duration-150',
                        isActive
                          ? 'bg-[var(--bg-elevated)] text-[var(--accent)] font-semibold border border-[var(--border-strong)]'
                          : 'text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-main)] border border-transparent',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <span aria-current={isActive ? 'page' : undefined}>{link.label}</span>
                    )}
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="pt-5 mt-6 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)] space-y-1">
              <p className="font-semibold text-[var(--text-main)]">{orgName}</p>
              <p>{address}</p>
            </div>
          </Container>
        </div>
      )}

      {/* Konten Utama */}
      <main id="main-content" className="flex-1 focus:outline-none" tabIndex={-1}>
        <Outlet context={{ profile, profileLoading } satisfies PublicOutletContext} />
      </main>

      {/* Tombol WhatsApp melayang dengan denyut */}
      {profile?.whatsapp && (
        <a
          href={formatWhatsappHref(profile.whatsapp)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Hubungi pengurus lewat WhatsApp"
          className="pulse-ring fixed bottom-5 right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-lg transition-transform duration-200 hover:scale-110 active:scale-95"
        >
          <WhatsAppIcon className="h-7 w-7 text-white" />
        </a>
      )}

      <Mascot />

      {/* Pita merah-emas */}
      <div className="ribbon mt-16" aria-hidden="true" />

      {/* Footer Resmi (tanpa tautan admin) */}
      <footer className="bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] text-[var(--text-muted)] pt-14 pb-10">
        <Container>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            {/* Identitas & Alamat */}
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full overflow-hidden border border-[var(--border-strong)] bg-black shrink-0 flex items-center justify-center">
                  <img
                    src={getActiveLogoUrl(profile?.logo_url)}
                    alt={DEFAULT_LOGO_ALT}
                    width={40}
                    height={40}
                    loading="lazy"
                    className="w-full h-full object-cover scale-105 rounded-full"
                  />
                </div>
                <span className="font-bold text-[var(--text-main)] text-base leading-snug">{orgName}</span>
              </div>

              <div className="flex items-start gap-2.5 text-sm">
                <MapPin className="w-4 h-4 text-[var(--accent)] shrink-0 mt-1" aria-hidden="true" />
                <address className="not-italic leading-relaxed max-w-sm">
                  <span className="block text-[var(--text-main)]">{address}</span>
                  <span className="block text-[var(--text-muted)]">{regionLabel}</span>
                </address>
              </div>
            </div>

            {/* Navigasi */}
            <nav className="md:col-span-3" aria-label="Navigasi footer">
              <h2 className="text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-3">Navigasi</h2>
              <ul className="space-y-1 text-sm">
                {NAV_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="inline-flex items-center min-h-[44px] sm:min-h-[36px] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors duration-150"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            {/* Kontak & media sosial */}
            <div className="md:col-span-4">
              <h2 className="text-xs font-semibold text-[var(--text-main)] uppercase tracking-wider mb-3">Hubungi Kami</h2>
              {socials.length > 0 ? (
                <ul className="flex flex-wrap gap-3">
                  {socials.map((s) => (
                    <li key={s.key}>
                      <a
                        href={s.href}
                        target={s.external ? '_blank' : undefined}
                        rel={s.external ? 'noopener noreferrer' : undefined}
                        aria-label={s.label}
                        title={s.label}
                        className="group flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                      >
                        <s.Icon className="h-6 w-6" style={{ color: s.color }} />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-[var(--text-faint)]">Kontak resmi belum tersedia.</p>
              )}
              {profile?.whatsapp && (
                <p className="mt-4 text-sm tabular-nums">
                  WhatsApp: <span className="text-[var(--text-main)] font-medium">{profile.whatsapp}</span>
                </p>
              )}
              {profile?.email && <p className="mt-1 text-sm break-all">Email: <span className="text-[var(--text-main)] font-medium">{profile.email}</span></p>}
            </div>
          </div>
        </Container>
      </footer>
    </div>
  )
}
