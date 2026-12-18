import { useMemo, useState } from 'react'
import {
  Users,
  Search,
  ChevronDown,
  Megaphone,
  CalendarDays,
  Music,
  Store,
  Package,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { Modal, Reveal, CountUp, EmptyState } from '@/components/ui'
import type { OrganizationMemberData, PublicGroupedMembersResponse } from '@/lib/api'
import { cn } from '@/lib/utils'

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

function matches(m: OrganizationMemberData, q: string, extra = ''): boolean {
  if (!q) return true
  return `${m.name} ${m.position} ${extra}`.toLowerCase().includes(q)
}

interface PersonPhotoProps {
  member: OrganizationMemberData
  size: number
  ring?: boolean
  onOpen: (m: OrganizationMemberData) => void
}

/** Foto bulat. Bila ada foto, bisa diketuk untuk melihat versi besar. */
function PersonPhoto({ member, size, ring, onOpen }: PersonPhotoProps) {
  const style = { width: size, height: size }
  const base = cn(
    'shrink-0 rounded-full object-cover',
    ring ? 'ring-[3px] ring-[var(--primary)] ring-offset-2 ring-offset-[var(--bg-surface)]' : 'border border-[var(--border-strong)]',
  )
  if (!member.photo_url) {
    return (
      <div
        style={style}
        aria-hidden="true"
        className={cn(
          base,
          'flex items-center justify-center bg-[var(--bg-elevated)] font-bold text-[var(--accent)]',
        )}
      >
        <span style={{ fontSize: Math.max(14, size * 0.3) }}>{getInitials(member.name)}</span>
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(member)}
      aria-label={`Lihat foto ${member.name} lebih besar`}
      className="group relative shrink-0 cursor-zoom-in rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      style={style}
    >
      <img
        src={member.photo_url}
        alt={`Foto ${member.name}`}
        width={size}
        height={size}
        loading="lazy"
        style={style}
        className={cn(base, 'transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none')}
      />
    </button>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-4">
      <h3 className="text-lg font-extrabold tracking-tight text-[var(--text-main)]">{children}</h3>
      <span className="h-px flex-1 bg-[var(--border-hairline)]" aria-hidden="true" />
    </div>
  )
}

export function OrgStructure({ data }: { data: PublicGroupedMembersResponse }) {
  const [query, setQuery] = useState('')
  const [openPhoto, setOpenPhoto] = useState<OrganizationMemberData | null>(null)
  const [openDivs, setOpenDivs] = useState<Set<number>>(new Set())
  const q = query.trim().toLowerCase()

  const patrons = useMemo(
    () => [
      ...data.pelindung.map((m) => ({ role: 'Pelindung', m })),
      ...data.pembina.map((m) => ({ role: 'Pembina', m })),
    ].filter(({ role, m }) => matches(m, q, role)),
    [data.pelindung, data.pembina, q],
  )
  const core = useMemo(
    () => [
      ...data.ketua.map((m) => ({ role: 'Ketua', m, lead: true })),
      ...data.wakil.map((m) => ({ role: 'Wakil Ketua', m, lead: false })),
      ...data.inti.map((m) => ({ role: '', m, lead: false })),
    ].filter(({ role, m }) => matches(m, q, role)),
    [data.ketua, data.wakil, data.inti, q],
  )
  const allDivisions = data.divisions.filter((d) => d.members.length > 0)
  const divisions = allDivisions
    .map((d) => ({
      ...d,
      members: d.members.filter((m) => matches(m, q, d.name) || d.name.toLowerCase().includes(q)),
    }))
    .filter((d) => d.members.length > 0)

  const totalMembers =
    data.pelindung.length + data.ketua.length + data.pembina.length + data.wakil.length + data.inti.length +
    allDivisions.reduce((n, d) => n + d.members.length, 0)
  const nothing = patrons.length === 0 && core.length === 0 && divisions.length === 0

  const toggle = (id: number) =>
    setOpenDivs((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const isOpen = (id: number) => Boolean(q) || openDivs.has(id)

  return (
    <div className="space-y-12">
      {/* Ringkasan: hanya angka nyata dari data */}
      <Reveal>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { icon: Users, label: 'Total Pengurus', value: totalMembers },
            { icon: Package, label: 'Divisi Aktif', value: allDivisions.length },
            { icon: ShieldCheck, label: 'Pelindung & Pembina', value: data.pelindung.length + data.pembina.length },
          ].map((s) => (
            <div
              key={s.label}
              className="flex flex-col items-center rounded-[var(--radius-lg)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-5 text-center"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-elevated)] text-[var(--accent)]">
                <s.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <dd className="mt-2 text-3xl font-extrabold tabular-nums text-[var(--text-main)]">
                <CountUp value={s.value} />
              </dd>
              <dt className="text-xs font-semibold text-[var(--text-muted)]">{s.label}</dt>
            </div>
          ))}
        </dl>
      </Reveal>

      {/* Pencarian */}
      <div className="relative mx-auto max-w-xl">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama, jabatan, atau divisi..."
          aria-label="Cari pengurus"
          className="min-h-[48px] w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-12 pr-5 text-[15px] text-[var(--text-main)] placeholder:text-[var(--text-faint)] focus:border-[var(--primary)] focus:outline-none"
        />
      </div>

      {nothing && (
        <EmptyState
          icon={<Search className="h-8 w-8 text-[var(--accent)]" />}
          title="Tidak ada yang cocok"
          description="Coba kata kunci lain, misalnya nama atau jabatan."
        />
      )}

      {patrons.length > 0 && (
        <section aria-label="Pelindung dan Pembina">
          <SectionLabel>Pelindung &amp; Pembina</SectionLabel>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {patrons.map(({ role, m }, i) => (
              <Reveal key={`${role}-${i}`} index={i}>
                <div className="lift flex h-full items-center gap-4 rounded-[var(--radius-lg)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
                  <PersonPhoto member={m} size={88} onOpen={setOpenPhoto} />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">{role}</p>
                    <h4 className="mt-0.5 font-bold leading-snug text-[var(--text-main)] break-words">{m.name}</h4>
                    <p className="text-sm text-[var(--text-muted)] break-words">{m.position}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {core.length > 0 && (
        <section aria-label="Pengurus inti">
          <SectionLabel>Pengurus Inti</SectionLabel>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {core.map(({ role, m, lead }, i) => (
              <Reveal key={`${role}-${i}`} index={i} className={lead ? 'col-span-2 lg:col-span-1' : undefined}>
                <div
                  className={cn(
                    'lift flex h-full flex-col items-center rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] px-3 py-6 text-center sm:px-4',
                    lead ? 'border-[var(--primary)]' : 'border-[var(--border-hairline)]',
                  )}
                >
                  <PersonPhoto member={m} size={lead ? 128 : 112} ring onOpen={setOpenPhoto} />
                  <h4 className="mt-4 font-bold leading-snug text-[var(--text-main)] break-words">{m.name}</h4>
                  <span className="mt-1.5 inline-block rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold text-[var(--text-muted)] break-words">
                    {m.position}
                  </span>
                  {m.bio && <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">{m.bio}</p>}
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {divisions.length > 0 && (
        <section aria-label="Divisi">
          <SectionLabel>Divisi</SectionLabel>
          {!q && (
            <div className="mb-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setOpenDivs(new Set(divisions.map((d) => d.id)))}
                className="btn-fx min-h-[44px] rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-semibold text-[var(--text-main)] cursor-pointer"
              >
                Buka Semua
              </button>
              <button
                type="button"
                onClick={() => setOpenDivs(new Set())}
                className="btn-fx min-h-[44px] rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-semibold text-[var(--text-main)] cursor-pointer"
              >
                Tutup Semua
              </button>
            </div>
          )}
          <div className="space-y-3">
            {divisions.map((d, i) => {
              const Icon = DIVISION_ICON[d.icon_key ?? ''] ?? Users
              const open = isOpen(d.id)
              const panelId = `div-panel-${d.id}`
              return (
                <Reveal key={d.id} index={i}>
                  <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                    <button
                      type="button"
                      onClick={() => toggle(d.id)}
                      aria-expanded={open}
                      aria-controls={panelId}
                      className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left cursor-pointer hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)] sm:px-5"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--primary-text)]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1 font-bold leading-snug text-[var(--text-main)]">{d.name}</span>
                      <span className="shrink-0 rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                        {d.members.length} orang
                      </span>
                      <ChevronDown
                        className={cn('h-5 w-5 shrink-0 text-[var(--text-muted)] transition-transform duration-300 motion-reduce:transition-none', open && 'rotate-180')}
                        aria-hidden="true"
                      />
                    </button>
                    <div
                      id={panelId}
                      role="region"
                      aria-label={`Anggota ${d.name}`}
                      hidden={!open}
                      className="border-t border-[var(--border-hairline)]"
                    >
                      <ul className="grid grid-cols-1 divide-y divide-[var(--border-hairline)] md:grid-cols-2 md:divide-y-0">
                        {d.members.map((m, j) => (
                          <li key={`${d.id}-${j}`} className="flex items-center gap-4 px-4 py-3.5 sm:px-5 md:border-b md:border-[var(--border-hairline)]">
                            <PersonPhoto member={m} size={64} onOpen={setOpenPhoto} />
                            <div className="min-w-0">
                              <p className="font-semibold leading-snug text-[var(--text-main)] break-words">{m.name}</p>
                              <p className="text-sm text-[var(--text-muted)] break-words">{m.position}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </Reveal>
              )
            })}
          </div>
        </section>
      )}

      <Modal
        isOpen={Boolean(openPhoto)}
        onClose={() => setOpenPhoto(null)}
        title={openPhoto?.name ?? 'Foto pengurus'}
        description={openPhoto?.position}
        size="md"
      >
        {openPhoto?.photo_url && (
          <img
            src={openPhoto.photo_url}
            alt={`Foto ${openPhoto.name}`}
            className="mx-auto max-h-[70vh] w-full rounded-[var(--radius-lg)] object-contain"
          />
        )}
      </Modal>
    </div>
  )
}
