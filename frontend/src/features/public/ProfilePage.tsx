import { useState, useEffect, useCallback } from 'react'
import {
    Users,
    Target,
    History,
    MapPin,
    Megaphone,
    CalendarDays,
    Music,
    Store,
    Package,
    type LucideIcon,
} from 'lucide-react'
import {
    Container,
    Badge,
    Skeleton,
    EmptyState,
    ErrorState,
    Reveal,
    WhatsAppIcon,
    GmailIcon,
    InstagramIcon,
    FacebookIcon,
    YouTubeIcon,
    BRAND_COLOR,
} from '@/components/ui'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
    getPublicProfile,
    getPublicMembers,
    type OrganizationProfileData,
    type OrganizationMemberData,
    type PublicGroupedMembersResponse,
    ApiError,
} from '@/lib/api'
import { getActiveLogoUrl, DEFAULT_LOGO_ALT } from '@/lib/branding'
import { cn } from '@/lib/utils'

const EMPTY_GROUPED_MEMBERS: PublicGroupedMembersResponse = {
    pelindung: [],
    ketua: [],
    pembina: [],
    wakil: [],
    inti: [],
    divisions: [],
}

const DIVISION_ICON: Record<string, LucideIcon> = {
    humas: Megaphone,
    acara: CalendarDays,
    kesenian: Music,
    usaha: Store,
    logistik: Package,
}

function getInitials(name: string): string {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('')
}

function normalizeWa(wa: string): string {
    const digits = wa.replace(/[^\d]/g, '')
    return digits.startsWith('0') ? `62${digits.slice(1)}` : digits
}

function socialHref(value: string, base: string): string {
    const v = value.trim()
    return /^https?:\/\//i.test(v) ? v : `${base}${v.replace(/^@/, '')}`
}

function SectionTitle({ icon: Icon, id, children }: { icon: LucideIcon; id: string; children: React.ReactNode }) {
    return (
        <h2 id={id} className="flex items-center gap-3 text-2xl font-extrabold tracking-tight text-[var(--text-main)] sm:text-3xl">
            <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-elevated)]">
                <Icon className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            </span>
            {children}
        </h2>
    )
}

function Avatar({ member, size }: { member: OrganizationMemberData; size: number }) {
    const style = { width: size, height: size }
    return member.photo_url ? (
        <img
            src={member.photo_url}
            alt={`Foto ${member.name}`}
            width={size}
            height={size}
            style={style}
            loading="lazy"
            className="shrink-0 rounded-full border border-[var(--border-strong)] object-cover"
        />
    ) : (
        <div
            style={style}
            aria-hidden="true"
            className="flex shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-base)] text-sm font-bold text-[var(--accent)]"
        >
            {getInitials(member.name)}
        </div>
    )
}

/** Simpul bagan: foto/inisial di atas, nama, lalu jabatan. */
function OrgNode({ member, role, featured }: { member: OrganizationMemberData; role?: string; featured?: boolean }) {
    return (
        <div
            className={cn(
                featured && 'order-first sm:order-none',
                'flex w-full flex-col items-center rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] px-4 py-5 text-center',
                featured ? 'border-[var(--accent)] shadow-[0_0_0_1px_var(--accent)]' : 'border-[var(--border-hairline)]',
            )}
        >
            <Avatar member={member} size={featured ? 72 : 56} />
            <h3 className={cn('mt-3 font-bold leading-snug text-[var(--text-main)] break-words', featured ? 'text-lg' : 'text-base')}>
                {member.name}
            </h3>
            <p className="mt-0.5 text-sm font-semibold text-[var(--accent)] break-words">{role ?? member.position}</p>
            {member.bio && <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">{member.bio}</p>}
        </div>
    )
}

function Connector() {
    return <div className="mx-auto h-8 w-px bg-[var(--border-strong)]" aria-hidden="true" />
}

function OrgChart({ data }: { data: PublicGroupedMembersResponse }) {
    const top: { role: string; m: OrganizationMemberData; featured?: boolean }[] = [
        ...data.pelindung.map((m) => ({ role: 'Pelindung', m })),
        ...data.ketua.map((m) => ({ role: 'Ketua', m, featured: true })),
        ...data.pembina.map((m) => ({ role: 'Pembina', m })),
    ]
    // Ketua selalu di tengah baris atas bila ketiganya ada.
    const order = (r: string) => (r === 'Pelindung' ? 0 : r === 'Ketua' ? 1 : 2)
    top.sort((a, b) => order(a.role) - order(b.role))
    const divisions = data.divisions.filter((d) => d.members.length > 0)

    const levels: React.ReactNode[] = []
    if (top.length > 0) {
        levels.push(
            <div key="top" className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end">
                {top.map(({ role, m, featured }, i) => (
                    <OrgNode key={`${role}-${i}`} member={m} role={role} featured={featured} />
                ))}
            </div>,
        )
    }
    if (data.wakil.length > 0) {
        levels.push(
            <div key="wakil" className="mx-auto grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
                {data.wakil.map((m, i) => (
                    <OrgNode key={`w-${i}`} member={m} />
                ))}
            </div>,
        )
    }
    if (data.inti.length > 0) {
        levels.push(
            <div key="inti" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {data.inti.map((m, i) => (
                    <OrgNode key={`i-${i}`} member={m} />
                ))}
            </div>,
        )
    }

    return (
        <div className="space-y-10">
            <div>
                {levels.map((lvl, i) => (
                    <Reveal key={i} index={i}>
                        {i > 0 && <Connector />}
                        {lvl}
                    </Reveal>
                ))}
            </div>

            {divisions.length > 0 && (
                <div>
                    {levels.length > 0 && <Connector />}
                    <h3 className="mb-5 text-center text-sm font-bold uppercase tracking-widest text-[var(--text-muted)]">Divisi</h3>
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                        {divisions.map((d, i) => {
                            const Icon = DIVISION_ICON[d.icon_key ?? ''] ?? Users
                            return (
                                <Reveal key={d.id} index={i}>
                                    <section
                                        aria-label={`Divisi ${d.name}`}
                                        className="h-full overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                                    >
                                        <header className="flex items-center gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-5 py-3.5">
                                            <Icon className="h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                                            <h4 className="font-bold text-[var(--text-main)] leading-snug">{d.name}</h4>
                                            <span className="ml-auto text-xs tabular-nums text-[var(--text-muted)]">{d.members.length} orang</span>
                                        </header>
                                        <ul className="divide-y divide-[var(--border-hairline)]">
                                            {d.members.map((m, j) => (
                                                <li key={`${d.id}-${j}`} className="flex items-center gap-3 px-5 py-3">
                                                    <Avatar member={m} size={40} />
                                                    <div className="min-w-0">
                                                        <p className="font-semibold leading-snug text-[var(--text-main)] break-words">{m.name}</p>
                                                        <p className="text-xs text-[var(--text-muted)] break-words">{m.position}</p>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    </section>
                                </Reveal>
                            )
                        })}
                    </div>
                </div>
            )}
        </div>
    )
}

export default function ProfilePage() {
    useDocumentTitle('Profil & Struktur')

    const [profile, setProfile] = useState<OrganizationProfileData | null>(null)
    const [grouped, setGrouped] = useState<PublicGroupedMembersResponse>(EMPTY_GROUPED_MEMBERS)
    const [isLoading, setIsLoading] = useState(true)
    const [errorMsg, setErrorMsg] = useState<string | null>(null)

    const loadData = useCallback(async () => {
        setIsLoading(true)
        setErrorMsg(null)
        try {
            const [profileRes, membersRes] = await Promise.all([getPublicProfile(), getPublicMembers()])
            setProfile(profileRes.data)
            setGrouped(membersRes)
        } catch (err: unknown) {
            setErrorMsg(
                err instanceof ApiError
                    ? err.message
                    : 'Gagal memuat informasi profil organisasi. Silakan coba beberapa saat lagi.',
            )
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        loadData()
    }, [loadData])

    const hasMembers =
        grouped.pelindung.length + grouped.ketua.length + grouped.pembina.length + grouped.wakil.length + grouped.inti.length > 0 ||
        grouped.divisions.some((d) => d.members.length > 0)

    const channels = profile
        ? ([
            profile.whatsapp && { k: 'wa', label: 'WhatsApp', href: `https://wa.me/${normalizeWa(profile.whatsapp)}`, Icon: WhatsAppIcon, color: BRAND_COLOR.whatsapp },
            profile.email && { k: 'mail', label: 'Gmail', href: `mailto:${profile.email}`, Icon: GmailIcon, color: BRAND_COLOR.gmail },
            profile.instagram && { k: 'ig', label: 'Instagram', href: socialHref(profile.instagram, 'https://instagram.com/'), Icon: InstagramIcon, color: BRAND_COLOR.instagram },
            profile.facebook && { k: 'fb', label: 'Facebook', href: socialHref(profile.facebook, 'https://facebook.com/'), Icon: FacebookIcon, color: BRAND_COLOR.facebook },
            profile.youtube && { k: 'yt', label: 'YouTube', href: socialHref(profile.youtube, 'https://youtube.com/@'), Icon: YouTubeIcon, color: BRAND_COLOR.youtube },
        ].filter(Boolean) as { k: string; label: string; href: string; Icon: typeof WhatsAppIcon; color: string }[])
        : []

    return (
        <div className="py-10 sm:py-14">
            <Container>
                {isLoading ? (
                    <div className="space-y-8">
                        <Skeleton className="h-56 w-full" />
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                            <Skeleton className="h-56 w-full" />
                            <Skeleton className="h-56 w-full" />
                        </div>
                    </div>
                ) : errorMsg ? (
                    <ErrorState title="Gagal Memuat Profil Organisasi" message={errorMsg} retryLabel="Coba lagi" onRetry={loadData} />
                ) : !profile ? (
                    <EmptyState
                        icon={<Users className="h-8 w-8 text-[var(--accent)]" />}
                        title="Profil Organisasi Belum Tersedia"
                        description="Informasi profil dan struktur pengurus akan tampil setelah diperbarui oleh pengurus."
                    />
                ) : (
                    <div className="space-y-20">
                        {/* 1. Pengantar */}
                        <section aria-labelledby="profile-heading">
                            <Reveal>
                                <div className="grid items-center gap-8 md:grid-cols-[auto_1fr] md:gap-12">
                                    <div className="mx-auto h-32 w-32 shrink-0 overflow-hidden rounded-full border-2 border-[var(--accent)] bg-black sm:h-40 sm:w-40 md:mx-0">
                                        <img
                                            src={getActiveLogoUrl(profile.logo_url)}
                                            alt={DEFAULT_LOGO_ALT}
                                            width={160}
                                            height={160}
                                            className="h-full w-full scale-105 rounded-full object-cover"
                                        />
                                    </div>
                                    <div className="min-w-0 space-y-4 text-center md:text-left">
                                        <Badge variant="info">{profile.region_label}</Badge>
                                        <h1 id="profile-heading" className="text-3xl font-extrabold leading-tight tracking-tight text-[var(--text-main)] sm:text-5xl">
                                            {profile.name}
                                        </h1>
                                        {profile.tagline && <p className="text-lg font-medium text-[var(--accent)]">{profile.tagline}</p>}
                                        <p className="max-w-3xl whitespace-pre-line text-[17px] leading-relaxed text-[var(--text-muted)]">{profile.about}</p>
                                    </div>
                                </div>
                            </Reveal>
                        </section>

                        {/* 2. Visi, Misi, Nilai */}
                        <section aria-labelledby="vm-heading" className="space-y-8">
                            <Reveal>
                                <SectionTitle icon={Target} id="vm-heading">Visi, Misi & Nilai</SectionTitle>
                            </Reveal>

                            <div className="grid gap-6 lg:grid-cols-12">
                                <Reveal className="lg:col-span-5">
                                    <div className="h-full rounded-[var(--radius-lg)] border border-[var(--accent)] bg-[var(--bg-surface)] p-7">
                                        <p className="text-xs font-bold uppercase tracking-widest text-[var(--accent)]">Visi</p>
                                        <p className="mt-4 whitespace-pre-line text-xl font-semibold leading-relaxed text-[var(--text-main)]">{profile.vision}</p>
                                    </div>
                                </Reveal>

                                <Reveal index={1} className="lg:col-span-7">
                                    <div className="h-full rounded-[var(--radius-lg)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7">
                                        <p className="text-xs font-bold uppercase tracking-widest text-[var(--accent)]">Misi</p>
                                        {profile.missions && profile.missions.length > 0 ? (
                                            <ol className="mt-4 space-y-4">
                                                {profile.missions.map((mission, idx) => (
                                                    <li key={idx} className="flex items-start gap-4">
                                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-extrabold tabular-nums text-[var(--primary-text)]">
                                                            {idx + 1}
                                                        </span>
                                                        <span className="pt-0.5 leading-relaxed text-[var(--text-main)]">{mission}</span>
                                                    </li>
                                                ))}
                                            </ol>
                                        ) : (
                                            <p className="mt-4 text-sm text-[var(--text-muted)]">Belum ada daftar misi.</p>
                                        )}
                                    </div>
                                </Reveal>
                            </div>

                            {profile.values && profile.values.length > 0 && (
                                <Reveal>
                                    <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">Nilai utama</p>
                                    <ul className="flex flex-wrap gap-3">
                                        {profile.values.map((val, idx) => (
                                            <li
                                                key={idx}
                                                className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-2.5 text-base font-semibold text-[var(--text-main)]"
                                            >
                                                {val}
                                            </li>
                                        ))}
                                    </ul>
                                </Reveal>
                            )}
                        </section>

                        {/* 3. Sejarah */}
                        {profile.history && (
                            <section aria-labelledby="history-heading" className="space-y-6">
                                <Reveal>
                                    <SectionTitle icon={History} id="history-heading">Sejarah Singkat</SectionTitle>
                                </Reveal>
                                <Reveal>
                                    <div className="border-l-2 border-[var(--accent)] pl-6">
                                        <p className="max-w-3xl whitespace-pre-line text-[17px] leading-[1.8] text-[var(--text-muted)]">{profile.history}</p>
                                    </div>
                                </Reveal>
                            </section>
                        )}

                        {/* 4. Struktur */}
                        <section aria-labelledby="members-heading" className="space-y-8">
                            <Reveal>
                                <SectionTitle icon={Users} id="members-heading">Struktur Kepengurusan</SectionTitle>
                                <p className="mt-3 max-w-2xl text-[var(--text-muted)]">
                                    Susunan pelindung, pembina, dan pengurus aktif Karang Taruna {profile.short_name}.
                                </p>
                            </Reveal>
                            {hasMembers ? (
                                <OrgChart data={grouped} />
                            ) : (
                                <EmptyState
                                    icon={<Users className="h-8 w-8 text-[var(--accent)]" />}
                                    title="Susunan Pengurus Belum Dipublikasikan"
                                    description="Daftar pengurus sedang disiapkan oleh admin."
                                />
                            )}
                        </section>

                        {/* 5. Kontak */}
                        <section aria-labelledby="contact-heading" className="space-y-6">
                            <Reveal>
                                <SectionTitle icon={MapPin} id="contact-heading">Kontak & Alamat</SectionTitle>
                            </Reveal>
                            <Reveal>
                                <div className="grid gap-8 rounded-[var(--radius-lg)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7 md:grid-cols-2">
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">Alamat sekretariat</p>
                                        <address className="mt-2 not-italic leading-relaxed text-[var(--text-main)]">
                                            {profile.address}
                                            <span className="block text-[var(--text-muted)]">{profile.region_label}</span>
                                        </address>
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">Kanal resmi</p>
                                        {channels.length > 0 ? (
                                            <ul className="mt-3 flex flex-wrap gap-3">
                                                {channels.map((c) => (
                                                    <li key={c.k}>
                                                        <a
                                                            href={c.href}
                                                            target={c.k === 'mail' ? undefined : '_blank'}
                                                            rel="noopener noreferrer"
                                                            className="inline-flex min-h-[48px] items-center gap-2.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-sm font-semibold text-[var(--text-main)] transition-colors hover:border-[var(--accent)]"
                                                        >
                                                            <c.Icon className="h-5 w-5" style={{ color: c.color }} />
                                                            {c.label}
                                                        </a>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p className="mt-2 text-sm text-[var(--text-faint)]">Kanal resmi belum tersedia.</p>
                                        )}
                                    </div>
                                </div>
                            </Reveal>
                        </section>
                    </div>
                )}
            </Container>
        </div>
    )
}