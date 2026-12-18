import type { ReactNode } from 'react'
import { Container } from './Container'
import { Reveal } from './Reveal'

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-red)]" aria-hidden="true" />
      {children}
    </span>
  )
}

interface PageHeroProps {
  label: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}

/** Pita judul halaman warga: label kecil, judul besar dengan kata bergradasi, dekorasi lembut. */
export function PageHero({ label, title, description, actions }: PageHeroProps) {
  return (
    <section className="relative overflow-hidden border-b border-[var(--border-hairline)] py-10 sm:py-14">
      <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-16 h-72 w-72 rounded-full bg-[var(--gold-bright)] opacity-20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-[var(--brand-red)] opacity-[0.06] blur-3xl" />
      <Container>
        <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="space-y-3 max-w-[68ch]">
            <Reveal><SectionLabel>{label}</SectionLabel></Reveal>
            <Reveal index={1}>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-[var(--text-main)]">{title}</h1>
            </Reveal>
            {description && (
              <Reveal index={2}>
                <p className="text-base sm:text-[17px] text-[var(--text-muted)] leading-relaxed">{description}</p>
              </Reveal>
            )}
          </div>
          {actions && <Reveal index={3} className="shrink-0">{actions}</Reveal>}
        </div>
      </Container>
    </section>
  )
}
