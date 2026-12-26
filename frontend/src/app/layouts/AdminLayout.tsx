import { useState, useEffect, useRef } from 'react'
import { NavLink, Outlet, Link, Navigate, useLocation, ScrollRestoration } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Calendar,
  Wallet,
  MessageSquare,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Image as ImageIcon,
  KeyRound,
  History,
} from 'lucide-react'
import { Badge, Button } from '@/components/ui'
import { cn } from '@/lib/utils'
import { AdminAuthProvider, useAdminAuth } from '@/features/admin/context/AdminAuthContext'
import { getPublicProfile, type OrganizationProfileData } from '@/lib/api'
import { useAdminNotifications } from '@/features/admin/useAdminNotifications'
import { getActiveLogoUrl, DEFAULT_LOGO_ALT } from '@/lib/branding'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  end?: boolean
}

interface NavGroup {
  group: string | null
  items: NavItem[]
}

const ROUTE_TITLES: Array<{ prefix: string; title: string; exact?: boolean }> = [
  { prefix: '/admin', title: 'Dashboard', exact: true },
  { prefix: '/admin/profil', title: 'Profil & Struktur' },
  { prefix: '/admin/agenda', title: 'Agenda' },
  { prefix: '/admin/galeri', title: 'Galeri' },
  { prefix: '/admin/aspirasi', title: 'Aspirasi Warga' },
  { prefix: '/admin/keuangan', title: 'Keuangan' },
  { prefix: '/admin/pengguna', title: 'Manajemen Akun' },
  { prefix: '/admin/log-aktivitas', title: 'Log Aktivitas' },
  { prefix: '/admin/ganti-sandi', title: 'Ganti Kata Sandi' },
]

function getPageTitle(pathname: string): string {
  for (const item of ROUTE_TITLES) {
    if (item.exact ? pathname === item.prefix : pathname.startsWith(item.prefix)) {
      return item.title
    }
  }
  return 'Panel Admin'
}

function AdminLayoutContent() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [profile, setProfile] = useState<OrganizationProfileData | null>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = 'light'
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [])

  const compact = isSidebarCollapsed
  const { currentUser, isLoading, logout, can } = useAdminAuth()
  const location = useLocation()
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)
  const drawerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    getPublicProfile()
      .then((res) => setProfile(res.data))
      .catch(() => { })
  }, [location.pathname])

  const { notifications } = useAdminNotifications(
    Boolean(currentUser && !currentUser.must_change_password),
    location.pathname,
  )

  const badgeFor = (to: string): { count: number; label: string } => {
    switch (to) {
      case '/admin/aspirasi': return { count: notifications.aspirations_new, label: 'aspirasi baru' }
      case '/admin/agenda': return { count: notifications.events_draft, label: 'agenda masih draf' }
      case '/admin/galeri': return { count: notifications.albums_draft, label: 'album masih draf' }
      case '/admin/keuangan': return { count: notifications.finance_draft, label: 'transaksi draf belum terbit' }
      case '/admin/log-aktivitas': return { count: notifications.activity_unread, label: 'aktivitas belum dilihat' }
      default: return { count: 0, label: '' }
    }
  }
  const totalBadges = ['/admin/aspirasi', '/admin/agenda', '/admin/galeri', '/admin/keuangan', '/admin/log-aktivitas']
    .reduce((n, to) => n + badgeFor(to).count, 0)

  // Judul tab menampilkan jumlah notifikasi agar tidak terlewat saat tab di latar belakang
  useEffect(() => {
    const clean = document.title.replace(/^\(\d+\)\s/, '')
    document.title = totalBadges > 0 ? `(${totalBadges > 99 ? '99+' : totalBadges}) ${clean}` : clean
    return () => {
      document.title = document.title.replace(/^\(\d+\)\s/, '')
    }
  }, [totalBadges, location.pathname])

  // Tutup drawer saat pindah halaman
  useEffect(() => {
    setIsMobileDrawerOpen(false)
  }, [location.pathname])

  // Focus trap & Esc untuk mobile drawer
  useEffect(() => {
    if (!isMobileDrawerOpen) {
      document.body.style.overflow = ''
      return
    }
    document.body.style.overflow = 'hidden'

    const focusTimer = window.setTimeout(() => {
      const firstFocusable = drawerRef.current?.querySelector<HTMLElement>(
        'a[href], button:not([disabled])',
      )
      firstFocusable?.focus()
    }, 20)

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setIsMobileDrawerOpen(false)
        window.requestAnimationFrame(() => menuButtonRef.current?.focus())
        return
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = Array.from(
          drawerRef.current.querySelectorAll<HTMLElement>(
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
  }, [isMobileDrawerOpen])

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await logout()
    } finally {
      setIsLoggingOut(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-main)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-[var(--primary)] animate-spin" aria-hidden="true" />
          <p className="text-sm text-[var(--text-muted)]">Memuat sesi administrasi...</p>
        </div>
      </div>
    )
  }

  const isSuperadmin = currentUser?.role === 'superadmin'
  const isPasswordChangeRequired = Boolean(currentUser?.must_change_password)
  const roleLabel =
    currentUser?.role === 'superadmin'
      ? 'Superadmin'
      : currentUser?.role === 'pengurus'
        ? currentUser.bidang_label || 'Pengurus'
        : 'Admin'
  const initial = (currentUser?.name || currentUser?.username || 'A').charAt(0).toUpperCase()
  const pageTitle = getPageTitle(location.pathname)

  if (isPasswordChangeRequired && location.pathname !== '/admin/ganti-sandi') {
    return <Navigate to="/admin/ganti-sandi" replace />
  }

  const allowed = (perm: string, item: NavItem): NavItem[] => (can(perm) ? [item] : [])

  const navGroups: NavGroup[] = [
    {
      group: null,
      items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true }],
    },
    {
      group: 'Konten',
      items: [
        ...allowed('profile.manage', { to: '/admin/profil', label: 'Profil', icon: Users }),
        ...allowed('agenda.manage', { to: '/admin/agenda', label: 'Agenda', icon: Calendar }),
        ...allowed('gallery.manage', { to: '/admin/galeri', label: 'Galeri', icon: ImageIcon }),
      ],
    },
    {
      group: 'Interaksi',
      items: allowed('aspiration.manage', { to: '/admin/aspirasi', label: 'Aspirasi', icon: MessageSquare }),
    },
    {
      group: 'Keuangan',
      items: allowed('finance.view', { to: '/admin/keuangan', label: 'Keuangan', icon: Wallet }),
    },
    ...(isSuperadmin
      ? [
        {
          group: 'Sistem',
          items: [
            { to: '/admin/pengguna', label: 'Manajemen Akun', icon: ShieldCheck },
            { to: '/admin/log-aktivitas', label: 'Log Aktivitas', icon: History },
          ],
        },
      ]
      : []),
    {
      group: 'Akun',
      items: [{ to: '/admin/ganti-sandi', label: 'Ganti Kata Sandi', icon: KeyRound }],
    },
  ]

  const SHORT: Record<string, string> = { '/admin/pengguna': 'Akun', '/admin/log-aktivitas': 'Log' }
  const fanItems: Array<NavItem & { short?: string }> = (
    isPasswordChangeRequired
      ? navGroups.flatMap((g) => g.items).filter((it) => it.to === '/admin/ganti-sandi')
      : navGroups.flatMap((g) => g.items).filter((it) => it.to !== '/admin/ganti-sandi')
  ).map((it) => ({ ...it, short: SHORT[it.to] }))
  const fanCount = fanItems.length
  const fanRadius = Math.max(140, (54 * (fanCount - 1)) / 1.5)
  const fanStep = fanCount > 1 ? 54 / fanRadius : 0
  const fanPos = fanItems.map((_, i) => {
    const a = Math.PI / 2 - i * fanStep
    return { x: Math.cos(a) * fanRadius, y: Math.sin(a) * fanRadius, top: a > 1.0 }
  })

  return (
    <div className="min-h-screen flex bg-[var(--bg-base)] text-[var(--text-main)] text-[15px]">
      <ScrollRestoration />
      {/* Sidebar Desktop & Mobile Drawer */}
      <aside
        id="admin-sidebar"
        className={cn(
          'hidden md:flex fixed inset-y-0 left-0 z-50 flex-col overflow-hidden bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] rounded-r-[2.25rem] transition-[width] duration-200 motion-reduce:transition-none',
          compact ? 'w-20' : 'w-64',
        )}
        aria-label="Navigasi Panel Admin"
      >
        {/* Header Sidebar */}
        <div
          className={cn(
            'shrink-0 flex border-b border-[var(--border-hairline)]',
            compact ? 'flex-col items-center gap-2 px-2 py-3' : 'h-16 sm:h-18 items-center justify-between gap-2 px-4',
          )}
        >
          <Link
            to={isPasswordChangeRequired ? '/admin/ganti-sandi' : '/admin'}
            onClick={() => setIsMobileDrawerOpen(false)}
            className={cn('flex items-center gap-3 min-w-0 overflow-hidden focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-[var(--radius-sm)] p-1 min-h-[44px]', compact ? 'justify-center' : 'flex-1')}
          >
            <div className="w-9 h-9 rounded-full overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-elevated)] shrink-0 flex items-center justify-center">
              <img
                src={getActiveLogoUrl(profile?.logo_url)}
                alt={DEFAULT_LOGO_ALT}
                width={36}
                height={36}
                className="w-full h-full object-cover scale-105 rounded-full"
              />
            </div>
            {!compact && (
              <span className="flex flex-col min-w-0">
                <span className="font-bold text-sm text-[var(--text-main)] tracking-tight leading-tight truncate">
                  Admin Portal
                </span>
                <span className="text-xs text-[var(--text-muted)] truncate">
                  RT 001 RW 004
                </span>
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setIsSidebarCollapsed((prev) => !prev)}
            className="hidden md:flex shrink-0 items-center justify-center w-9 h-9 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
            aria-label={compact ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {compact ? (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Grup Navigasi */}
        <nav className="flex-1 pt-6 pb-4 pl-3 pr-0 space-y-5 overflow-y-auto" aria-label="Menu Administrasi">
          {navGroups.filter((g) => g.items.length > 0).map((group, gIdx) => (
            <div key={group.group ?? `root-${gIdx}`} className="space-y-1">
              {group.group && !compact && (
                <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-faint)]">
                  {group.group}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon
                const isItemDisabled = isPasswordChangeRequired && item.to !== '/admin/ganti-sandi'

                if (isItemDisabled) {
                  return (
                    <div
                      key={item.to}
                      aria-disabled="true"
                      title="Selesaikan ganti kata sandi sementara terlebih dahulu"
                      className={cn(
                        'flex items-center gap-3 pl-4 pr-3 py-2.5 rounded-l-[28px] text-sm font-medium min-h-[44px]',
                        'text-[var(--text-faint)] opacity-45 cursor-not-allowed select-none',
                      )}
                    >
                      <Icon className="w-5 h-5 shrink-0" aria-hidden={true} />
                      {!compact && (
                        <span className="truncate flex-1">{item.label}</span>
                      )}
                    </div>
                  )
                }

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setIsMobileDrawerOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 pl-4 pr-3 py-2.5 rounded-l-[28px] text-sm font-medium transition-colors duration-150 motion-reduce:transition-none min-h-[44px]',
                        'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]',
                        compact && 'justify-center pl-0 pr-0',
                        isActive
                          ? 'tongue-on font-semibold'
                          : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-main)]',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <div className="relative shrink-0">
                          <Icon className="w-5 h-5 shrink-0" aria-hidden={true} />
                          {compact && badgeFor(item.to).count > 0 && (
                            <span
                              className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[var(--danger)] rounded-full ring-2 ring-[var(--bg-surface)]"
                              title={`${badgeFor(item.to).count} ${badgeFor(item.to).label}`}
                            />
                          )}
                        </div>
                        {!compact && (
                          <>
                            <span
                              className="truncate flex-1"
                              aria-current={isActive ? 'page' : undefined}
                            >
                              {item.label}
                            </span>
                            {badgeFor(item.to).count > 0 && (
                              <span
                                className={cn(
                                  'min-w-[22px] px-1.5 py-0.5 text-center text-[11px] font-bold rounded-full tabular-nums shrink-0',
                                  isActive
                                    ? 'bg-[var(--danger)] text-white'
                                    : 'bg-[var(--danger)] text-white shadow-sm',
                                )}
                                title={`${badgeFor(item.to).count} ${badgeFor(item.to).label}`}
                                aria-label={`${badgeFor(item.to).count} ${badgeFor(item.to).label}`}
                              >
                                {badgeFor(item.to).count > 99 ? '99+' : badgeFor(item.to).count}
                              </span>
                            )}
                          </>
                        )}
                      </>
                    )}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        {/* Footer Sidebar */}
        <div className="p-3 shrink-0 border-t border-[var(--border-hairline)]">
          <Link
            to="/"
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'flex items-center gap-2 text-xs text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors px-3 min-h-[44px] rounded-[var(--radius-sm)]',
              compact && 'justify-center px-0',
            )}
          >
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!compact && <span>Buka Halaman Warga</span>}
          </Link>
        </div>
      </aside>

      {/* Menu melingkar (HP) */}
      <div className="md:hidden">
        {isMobileDrawerOpen && (
          <div
            onClick={() => setIsMobileDrawerOpen(false)}
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-[1px]"
            aria-hidden="true"
          />
        )}
        <div
          ref={drawerRef}
          id="admin-sidebar-fan"
          role={isMobileDrawerOpen ? 'dialog' : undefined}
          aria-modal={isMobileDrawerOpen ? 'true' : undefined}
          aria-label="Menu navigasi admin"
          className="fixed z-50 right-5 bottom-6 w-16 h-16"
        >
          {fanItems.map((item, idx) => {
            const Icon = item.icon
            const pos = fanPos[idx]
            const active = item.end
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to)
            const style: React.CSSProperties = isMobileDrawerOpen
              ? { transform: `translate(${-pos.x}px, ${-pos.y}px)`, transitionDelay: `${idx * 30}ms` }
              : { transform: 'translate(0,0) scale(0.4)' }
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setIsMobileDrawerOpen(false)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                style={style}
                tabIndex={isMobileDrawerOpen ? 0 : -1}
                className={cn(
                  'absolute left-[8px] top-[8px] w-12 h-12 rounded-full flex items-center justify-center border shadow-lg',
                  'transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none',
                  'focus-visible:outline-2 focus-visible:outline-[var(--accent)] focus-visible:outline-offset-2',
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-text)] border-transparent'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-main)] border-[var(--border-strong)]',
                  isMobileDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none invisible',
                )}
              >
                <Icon className="w-5 h-5" aria-hidden={true} />
                {badgeFor(item.to).count > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--danger)] text-[10px] font-bold text-white flex items-center justify-center tabular-nums">
                    {badgeFor(item.to).count > 99 ? '99+' : badgeFor(item.to).count}
                  </span>
                )}
                <span className={cn(pos.top ? 'bottom-full mb-1.5 left-1/2 -translate-x-1/2' : 'right-[56px]', 'absolute whitespace-nowrap rounded-full bg-[var(--bg-surface)] border border-[var(--border-strong)] px-2.5 py-1 text-xs font-bold text-[var(--text-main)] pointer-events-none')}>
                  {item.short ?? item.label}
                </span>
              </NavLink>
            )
          })}
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setIsMobileDrawerOpen((v) => !v)}
            aria-expanded={isMobileDrawerOpen}
            aria-label={isMobileDrawerOpen ? 'Tutup menu navigasi admin' : 'Buka menu navigasi admin'}
            className="absolute inset-0 rounded-full bg-[var(--primary)] text-[var(--primary-text)] flex items-center justify-center shadow-[0_10px_30px_rgba(237,183,23,0.4)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <span className={cn('transition-transform duration-300 motion-reduce:transition-none', isMobileDrawerOpen && 'rotate-90')}>
              {isMobileDrawerOpen ? <X className="w-7 h-7" aria-hidden="true" /> : <Menu className="w-7 h-7" aria-hidden="true" />}
            </span>
            {!isMobileDrawerOpen && totalBadges > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[var(--danger)] text-[11px] font-bold text-white ring-2 ring-[var(--bg-base)] flex items-center justify-center tabular-nums">
                {totalBadges > 99 ? '99+' : totalBadges}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Konten Utama */}
      <div
        className={cn(
          'flex-1 flex flex-col transition-all duration-200 min-w-0',
          isSidebarCollapsed ? 'md:pl-20' : 'md:pl-64',
        )}
      >
        {/* Topbar */}
        <header className="h-16 sm:h-18 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] sticky top-0 z-20 flex items-center justify-between px-4 sm:px-8 gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="font-bold text-base sm:text-lg text-[var(--text-main)] truncate">
              {pageTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] flex items-center justify-center text-xs font-bold text-[var(--text-main)] shrink-0"
                aria-hidden="true"
              >
                {initial}
              </div>
              <div className="hidden sm:flex items-center gap-2">
                <span className="text-sm font-semibold text-[var(--text-main)]">
                  {currentUser?.name || currentUser?.username}
                </span>
                <Badge variant={isSuperadmin ? 'preview' : 'info'}>{roleLabel}</Badge>
              </div>
            </div>

            <Link
              to="/admin/ganti-sandi"
              className="inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-2 sm:px-3 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-strong)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
              title="Ganti Kata Sandi"
              aria-label="Ganti Kata Sandi"
            >
              <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Ganti Kata Sandi</span>
            </Link>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="text-[var(--danger)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-surface)] min-h-[44px]"
              title="Keluar dari sesi admin"
              aria-label="Keluar dari sesi admin"
            >
              {isLoggingOut ? (
                <Loader2 className="w-4 h-4 sm:mr-1.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="w-4 h-4 sm:mr-1.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isLoggingOut ? 'Keluar...' : 'Keluar'}
              </span>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 pb-28 md:pb-8 min-w-0">
          <div key={location.pathname} className="pop-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

export default function AdminLayout() {
  return (
    <AdminAuthProvider>
      <AdminLayoutContent />
    </AdminAuthProvider>
  )
}
