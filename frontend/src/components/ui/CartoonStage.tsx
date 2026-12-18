import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Sprout, Trophy, Music, Users, Sun, Sunset, Moon, Play, Pause, ArrowRight, MousePointerClick } from 'lucide-react'
import { cn } from '@/lib/utils'

type TimeOfDay = 'pagi' | 'sore' | 'malam'

const INK = '#2B1D0E'
const GOLD = '#EDB717'
const RED = '#E13438'

const PALETTE: Record<TimeOfDay, { top: string; bot: string; sun: string; hill: string; ground: string; night: boolean; glow: boolean }> = {
  pagi: { top: '#7DD3FC', bot: '#FFF3D1', sun: '#FDE047', hill: '#86D98F', ground: '#5CC46B', night: false, glow: false },
  sore: { top: '#FB923C', bot: '#FDE68A', sun: '#FEF08A', hill: '#6BBF7A', ground: '#4BAE5E', night: false, glow: true },
  malam: { top: '#1E1B4B', bot: '#4C3F7A', sun: '#FEF9C3', hill: '#2F7A57', ground: '#256B49', night: true, glow: true },
}

const SCENES = [
  {
    key: 'bakti', label: 'Kerja Bakti', Icon: Sprout, title: 'Gotong royong menjaga lingkungan',
    desc: 'Pemuda dan warga bahu-membahu membersihkan serta merawat lingkungan sekitar.',
    hint: 'Klik panggung untuk menebar tunas!', stickers: ['🌱', '🌿', '🌻', '🦋', '✨'],
    link: { to: '/agenda', label: 'Lihat agenda kegiatan' },
  },
  {
    key: 'olahraga', label: 'Olahraga', Icon: Trophy, title: 'Sehat dan akrab lewat olahraga',
    desc: 'Futsal dan olahraga bersama untuk menyehatkan badan sekaligus mempererat kebersamaan.',
    hint: 'Klik panggung untuk mencetak gol!', stickers: ['⚽', 'GOOOL!', '🏆', '🔥', '⭐'],
    link: { to: '/dokumentasi', label: 'Lihat dokumentasi' },
  },
  {
    key: 'kesenian', label: 'Kesenian', Icon: Music, title: 'Panggung kreativitas pemuda',
    desc: 'Musik, tari, dan hiburan yang menyatukan warga dalam acara kebersamaan.',
    hint: 'Klik panggung untuk memeriahkan suasana!', stickers: ['🎵', '🎶', '🎆', '✨', 'MERIAH!'],
    link: { to: '/agenda', label: 'Lihat agenda kegiatan' },
  },
  {
    key: 'musyawarah', label: 'Aspirasi', Icon: Users, title: 'Suara warga didengar',
    desc: 'Punya usulan untuk lingkungan? Sampaikan lewat kanal aspirasi, tanpa perlu masuk akun.',
    hint: 'Klik panggung untuk mengirim usulan!', stickers: ['💬', '📮', '💡', '👍', 'USUL!'],
    link: { to: '/aspirasi', label: 'Kirim aspirasi' },
  },
]

/** Tokoh kartun sederhana berjaket emas/merah khas Karang Taruna. */
function Person({ x, y, jacket = GOLD, hair = INK, skin = '#F6C9A0', cls = 'c-bounce', delay = 0, flip = false, children }: {
  x: number; y: number; jacket?: string; hair?: string; skin?: string; cls?: string; delay?: number; flip?: boolean; children?: ReactNode
}) {
  return (
    <g transform={`translate(${x},${y}) scale(${flip ? -1 : 1},1)`}>
      <g className={cn('cg', cls)} style={{ animationDelay: `${delay}s` }}>
        <line x1="-7" y1="62" x2="-9" y2="84" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <line x1="7" y1="62" x2="9" y2="84" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <rect x="-15" y="26" width="30" height="38" rx="12" fill={jacket} stroke={INK} strokeWidth="2.8" />
        <path d="M0 28 V62" stroke={jacket === GOLD ? RED : GOLD} strokeWidth="3" />
        <circle cx="0" cy="9" r="18" fill={skin} stroke={INK} strokeWidth="2.8" />
        <path d="M-18 6 Q0 -18 18 6 Q0 -2 -18 6Z" fill={hair} stroke={INK} strokeWidth="2" />
        <g className="cg c-blink">
          <circle cx="-6" cy="11" r="2.3" fill={INK} />
          <circle cx="6" cy="11" r="2.3" fill={INK} />
        </g>
        <path d="M-5 18 Q0 23 5 18" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        {children}
      </g>
    </g>
  )
}

function Cloud({ x, y, cls, night }: { x: number; y: number; cls: string; night: boolean }) {
  return (
    <g transform={`translate(${x},${y})`} opacity={night ? 0.3 : 0.92}>
      <g className={cls}>
        <path d="M0 40h86a18 18 0 0 0 2-35.8A24 24 0 0 0 42-4a19 19 0 0 0-30 15A15 15 0 0 0 0 40Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      </g>
    </g>
  )
}

function Sky({ t }: { t: TimeOfDay }) {
  const p = PALETTE[t]
  return (
    <>
      <defs>
        <linearGradient id={`sky-${t}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.top} />
          <stop offset="1" stopColor={p.bot} />
        </linearGradient>
      </defs>
      <rect width="900" height="420" fill={`url(#sky-${t})`} />
      {p.night &&
        [[110, 58], [220, 38], [380, 64], [560, 42], [720, 68], [810, 35]].map(([cx, cy], i) => (
          <circle key={i} className="cg c-twinkle" style={{ animationDelay: `${i * 0.4}s` }} cx={cx} cy={cy} r="3" fill="#FEF08A" />
        ))}
      {p.night ? (
        <g transform="translate(790,72)">
          <circle r="28" fill="#FEF9C3" stroke={INK} strokeWidth="2.5" />
          <circle cx="11" cy="-6" r="23" fill={p.top} />
        </g>
      ) : (
        <g transform="translate(790,72)">
          <g className="cg c-sun">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <line key={a} x1="0" y1="-44" x2="0" y2="-34" stroke="#F59E0B" strokeWidth="4" strokeLinecap="round" transform={`rotate(${a})`} />
            ))}
          </g>
          <circle r="26" fill={p.sun} stroke={INK} strokeWidth="2.8" />
          <circle cx="-7" cy="-3" r="2.2" fill={INK} />
          <circle cx="7" cy="-3" r="2.2" fill={INK} />
          <path d="M-6 6 Q0 12 6 6" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </g>
      )}
      <Cloud x={110} y={52} cls="c-cloud" night={p.night} />
      <Cloud x={470} y={40} cls="c-cloud-slow" night={p.night} />
    </>
  )
}

function Hills({ t }: { t: TimeOfDay }) {
  const p = PALETTE[t]
  return (
    <>
      <path d="M0 320 Q180 225 390 295 T900 280 L900 420 L0 420Z" fill={p.hill} stroke={INK} strokeWidth="3" />
      <path d="M0 348 Q260 285 540 335 T900 318 L900 420 L0 420Z" fill={p.ground} stroke={INK} strokeWidth="3" />
    </>
  )
}

function Tree({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${s})`}>
      <g className="cg c-sway" style={{ animationDelay: `${delay}s` }}>
        <rect x="-10" y="65" width="20" height="72" rx="6" fill="#92400E" stroke={INK} strokeWidth="3" />
        <circle cy="48" r="46" fill="#2F9E5B" stroke={INK} strokeWidth="3" />
        <circle cx="-28" cy="60" r="28" fill="#44B56E" stroke={INK} strokeWidth="2.8" />
        <circle cx="28" cy="58" r="28" fill="#5CC46B" stroke={INK} strokeWidth="2.8" />
        <circle cx="-10" cy="34" r="6" fill={GOLD} />
        <circle cx="18" cy="48" r="5" fill="#FB7185" />
      </g>
    </g>
  )
}

function Butterfly({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <g className="c-fly">
        <g className="cg c-wing">
          <ellipse cx="-8" cy="-4" rx="9" ry="6" fill={GOLD} stroke={INK} strokeWidth="2" />
          <ellipse cx="8" cy="-4" rx="9" ry="6" fill={RED} stroke={INK} strokeWidth="2" />
        </g>
        <line x1="0" y1="-8" x2="0" y2="6" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      </g>
    </g>
  )
}

function SceneBakti({ t }: { t: TimeOfDay }) {
  return (
    <>
      <Sky t={t} />
      <Hills t={t} />
      <Tree x={105} y={190} delay={0} />
      <Tree x={255} y={225} s={0.72} delay={0.8} />
      <Tree x={820} y={215} s={0.85} delay={0.4} />
      {/* tong sampah */}
      <g transform="translate(610,300)">
        <path d="M0 0h54l-5 62a6 6 0 0 1-6 5H11a6 6 0 0 1-6-5Z" fill="#44B56E" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <rect x="-6" y="-8" width="66" height="12" rx="5" fill="#2F9E5B" stroke={INK} strokeWidth="3" />
        <path d="M27 20 l-5 10 h10 z M27 20 l5 10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {/* penyapu */}
      <Person x={430} y={265} jacket={GOLD} cls="c-bounce">
        <g transform="translate(18,34)">
          <g className="cg c-swing">
            <line x1="0" y1="0" x2="14" y2="52" stroke="#92400E" strokeWidth="4" strokeLinecap="round" />
            <path d="M8 50 l14 0 l6 16 h-26z" fill="#FDE68A" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          </g>
        </g>
      </Person>
      {/* pembawa papan */}
      <Person x={300} y={278} jacket={RED} hair="#5B3A1A" delay={0.7}>
        <line x1="24" y1="46" x2="24" y2="-22" stroke="#92400E" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="-18" y="-42" width="86" height="26" rx="7" fill="#fff" stroke={INK} strokeWidth="2.4" />
        <text x="25" y="-24" fontFamily="inherit" fontSize="10" fontWeight="800" fill="#8A5A00" textAnchor="middle">GOTONG ROYONG</text>
      </Person>
      <Butterfly x={340} y={190} />
      {[360, 520, 700].map((x, i) => (
        <g key={x} transform={`translate(${x},${350 + (i % 2) * 8})`} className="cg c-sway" style={{ animationDelay: `${i * 0.5}s` }}>
          <line x1="0" y1="16" x2="0" y2="-2" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <circle cx="0" cy="-6" r="7" fill={i === 1 ? RED : GOLD} stroke={INK} strokeWidth="2.2" />
          <circle cx="0" cy="-6" r="2.4" fill="#fff" />
        </g>
      ))}
    </>
  )
}

function SceneOlahraga({ t }: { t: TimeOfDay }) {
  return (
    <>
      <Sky t={t} />
      <Hills t={t} />
      {/* lapangan */}
      <path d="M40 410 L150 322 H760 L870 410Z" fill="#3FAE5A" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M450 322 V410 M300 410 Q450 340 600 410" fill="none" stroke="#fff" strokeWidth="3" />
      {/* gawang */}
      <g transform="translate(700,262)">
        <path d="M0 62 V0 H92 V62" fill="rgba(255,255,255,.35)" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        {[18, 36, 54, 72].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="62" stroke="#fff" strokeWidth="1.6" opacity=".8" />)}
        {[16, 32, 48].map((y) => <line key={y} x1="0" y1={y} x2="92" y2={y} stroke="#fff" strokeWidth="1.6" opacity=".8" />)}
      </g>
      {/* penjaga gawang */}
      <Person x={745} y={292} jacket={RED} hair="#5B3A1A" cls="c-bounce-fast" delay={0.3} flip>
        <line x1="-15" y1="34" x2="-30" y2="22" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <line x1="15" y1="34" x2="30" y2="22" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      </Person>
      {/* penendang */}
      <Person x={200} y={290} jacket={GOLD} cls="c-bounce" />
      <g transform="translate(262,368)">
        <g className="c-ball">
          <circle r="13" fill="#fff" stroke={INK} strokeWidth="2.8" />
          <path d="M0 -5 l5 4 l-2 6 h-6 l-2 -6z" fill={INK} />
        </g>
      </g>
      {/* penonton */}
      <g transform="translate(70,300)">
        <g className="cg c-bounce-fast">
          <circle r="15" fill="#F6C9A0" stroke={INK} strokeWidth="2.6" cy="0" />
          <rect x="-13" y="12" width="26" height="26" rx="10" fill={RED} stroke={INK} strokeWidth="2.6" />
          <circle cx="-5" cy="2" r="2" fill={INK} /><circle cx="5" cy="2" r="2" fill={INK} />
          <path d="M-5 7 Q0 12 5 7" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      </g>
      <Tree x={845} y={240} s={0.6} />
    </>
  )
}

function SceneKesenian({ t }: { t: TimeOfDay }) {
  const night = PALETTE[t].glow
  return (
    <>
      <Sky t={t} />
      <Hills t={t} />
      {/* panggung */}
      <rect x="190" y="268" width="520" height="22" rx="6" fill="#B7791F" stroke={INK} strokeWidth="3" />
      <rect x="205" y="290" width="490" height="96" fill="#8A5A00" stroke={INK} strokeWidth="3" />
      <path d="M210 268 V120 Q450 90 690 120 V268" fill="#FFF3D1" stroke={INK} strokeWidth="3" />
      <path d="M210 120 Q330 150 250 268 H210Z" fill={RED} stroke={INK} strokeWidth="3" />
      <path d="M690 120 Q570 150 650 268 H690Z" fill={RED} stroke={INK} strokeWidth="3" />
      <rect x="330" y="132" width="240" height="30" rx="9" fill={GOLD} stroke={INK} strokeWidth="2.6" />
      <text x="450" y="153" fontFamily="inherit" fontSize="15" fontWeight="800" fill={INK} textAnchor="middle">PANGGUNG KREATIF</text>
      {/* lampion */}
      {[260, 340, 560, 640].map((x, i) => (
        <g key={x} transform={`translate(${x},176)`}>
          <line x1="0" y1="-44" x2="0" y2="0" stroke={INK} strokeWidth="2" />
          <g className={cn('c-lantern', !night && 'opacity-90')} style={{ animationDelay: `${i * 0.4}s` }}>
            <ellipse cy="14" rx="12" ry="15" fill={i % 2 ? GOLD : RED} stroke={INK} strokeWidth="2.4" />
            <line x1="0" y1="-2" x2="0" y2="30" stroke={INK} strokeWidth="1.6" opacity=".5" />
          </g>
        </g>
      ))}
      {/* gitaris */}
      <Person x={360} y={198} jacket={GOLD} cls="c-sway">
        <ellipse cx="22" cy="52" rx="20" ry="14" transform="rotate(-24 22 52)" fill="#C0762B" stroke={INK} strokeWidth="2.6" />
        <circle cx="22" cy="52" r="4" fill={INK} />
        <line x1="32" y1="44" x2="58" y2="20" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      </Person>
      {/* penabuh */}
      <Person x={540} y={198} jacket={RED} hair="#5B3A1A" cls="c-bounce-fast">
        <ellipse cx="0" cy="68" rx="26" ry="14" fill="#fff" stroke={INK} strokeWidth="2.8" />
        <rect x="-26" y="68" width="52" height="16" fill="#fff" stroke={INK} strokeWidth="2.8" />
        <ellipse cx="0" cy="84" rx="26" ry="9" fill="#E5E7EB" stroke={INK} strokeWidth="2.6" />
      </Person>
      {/* nada */}
      {[['♪', 410, 190, 0], ['♫', 470, 176, 0.9], ['♪', 600, 190, 1.7], ['♬', 300, 190, 2.3]].map(([ch, x, y, d]) => (
        <text key={String(x)} className="c-note" style={{ animationDelay: `${d}s` }} x={Number(x)} y={Number(y)} fontSize="30" fontWeight="800" fill={RED} stroke={INK} strokeWidth="1.2">{ch}</text>
      ))}
      <Butterfly x={90} y={210} />
    </>
  )
}

function SceneMusyawarah({ t }: { t: TimeOfDay }) {
  return (
    <>
      <Sky t={t} />
      <Hills t={t} />
      {/* balai warga */}
      <g transform="translate(250,150)">
        <rect x="10" y="60" width="400" height="140" rx="10" fill="#FFF3D1" stroke={INK} strokeWidth="3" />
        <path d="M-10 66 L210 8 L430 66Z" fill={RED} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <rect x="140" y="22" width="140" height="26" rx="8" fill={GOLD} stroke={INK} strokeWidth="2.4" />
        <text x="210" y="40" fontFamily="inherit" fontSize="12" fontWeight="800" fill={INK} textAnchor="middle">BALAI WARGA</text>
        <rect x="30" y="86" width="70" height="60" rx="6" fill="#BAE6FD" stroke={INK} strokeWidth="2.6" />
        <rect x="320" y="86" width="70" height="60" rx="6" fill="#BAE6FD" stroke={INK} strokeWidth="2.6" />
        <rect x="170" y="110" width="80" height="90" rx="8" fill="#B7791F" stroke={INK} strokeWidth="2.6" />
      </g>
      {/* kotak aspirasi */}
      <g transform="translate(100,282)">
        <rect x="0" y="0" width="76" height="86" rx="8" fill={GOLD} stroke={INK} strokeWidth="3" />
        <rect x="14" y="14" width="48" height="8" rx="4" fill={INK} />
        <text x="38" y="52" fontFamily="inherit" fontSize="11" fontWeight="800" fill={INK} textAnchor="middle">ASPIRASI</text>
        <path d="M30 66 h16" stroke={RED} strokeWidth="4" strokeLinecap="round" />
        <g className="c-paper"><rect x="20" y="-30" width="36" height="26" rx="3" fill="#fff" stroke={INK} strokeWidth="2.2" transform="rotate(-8 38 -17)" /></g>
      </g>
      {/* warga */}
      <Person x={290} y={300} jacket={GOLD} delay={0} />
      <Person x={410} y={304} jacket={RED} hair="#5B3A1A" delay={0.5} />
      <Person x={540} y={300} jacket={GOLD} hair="#8A4B1F" delay={1} flip />
      <g transform="translate(310,268)"><g className="cg c-speak">
        <path d="M0 0h56a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H24l-12 10v-10H0a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z" fill="#fff" stroke={INK} strokeWidth="2.4" />
        <text x="28" y="24" fontFamily="inherit" fontSize="13" fontWeight="800" fill={RED} textAnchor="middle">Usul!</text>
      </g></g>
      <g transform="translate(560,262)"><g className="cg c-speak" style={{ animationDelay: '2.4s' }}>
        <path d="M0 0h76a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H34l-12 10v-10H0a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z" fill="#fff" stroke={INK} strokeWidth="2.4" />
        <text x="38" y="24" fontFamily="inherit" fontSize="12" fontWeight="800" fill="#8A5A00" textAnchor="middle">Setuju!</text>
      </g></g>
      <Tree x={820} y={215} s={0.8} delay={0.3} />
    </>
  )
}

const SCENE_FNS = [SceneBakti, SceneOlahraga, SceneKesenian, SceneMusyawarah]

interface Sticker { id: number; x: number; y: number; text: string }

export function CartoonStage({ className }: { className?: string }) {
  const [scene, setScene] = useState(0)
  const [time, setTime] = useState<TimeOfDay>('pagi')
  const [auto, setAuto] = useState(false)
  const [stickers, setStickers] = useState<Sticker[]>([])
  const idRef = useRef(0)
  const S = SCENES[scene]
  const SceneFn = SCENE_FNS[scene]

  useEffect(() => {
    if (!auto) return
    const id = window.setInterval(() => setScene((s) => (s + 1) % SCENES.length), 6000)
    return () => window.clearInterval(id)
  }, [auto])

  const spawn = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const items = SCENES[scene].stickers
    const text = items[Math.floor(Math.random() * items.length)]
    const id = ++idRef.current
    setStickers((s) => [...s.slice(-8), { id, x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, text }])
    window.setTimeout(() => setStickers((s) => s.filter((k) => k.id !== id)), 1500)
  }, [scene])

  const times: { k: TimeOfDay; label: string; Icon: typeof Sun }[] = [
    { k: 'pagi', label: 'Pagi', Icon: Sun },
    { k: 'sore', label: 'Sore', Icon: Sunset },
    { k: 'malam', label: 'Malam', Icon: Moon },
  ]

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div role="tablist" aria-label="Pilih adegan" className="flex flex-wrap gap-2">
          {SCENES.map((sc, i) => (
            <button
              key={sc.key}
              role="tab"
              aria-selected={i === scene}
              onClick={() => { setScene(i); setAuto(false) }}
              className={cn(
                'btn-fx inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full border text-sm font-bold cursor-pointer',
                i === scene
                  ? 'bg-[var(--primary)] border-[var(--primary-hover)] text-[var(--primary-text)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-main)]',
              )}
            >
              <sc.Icon className="w-4 h-4" aria-hidden="true" />
              {sc.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1" role="group" aria-label="Waktu">
            {times.map(({ k, label, Icon }) => (
              <button
                key={k}
                onClick={() => setTime(k)}
                aria-pressed={time === k}
                aria-label={label}
                className={cn('inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-xs font-bold cursor-pointer transition-colors',
                  time === k ? 'bg-[var(--primary)] text-[var(--primary-text)]' : 'text-[var(--text-muted)]')}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
          <button
            onClick={() => setAuto((a) => !a)}
            aria-pressed={auto}
            className="btn-fx inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-[var(--text-main)] text-[var(--bg-base)] text-sm font-bold cursor-pointer"
          >
            {auto ? <Pause className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
            {auto ? 'Jeda' : 'Putar cerita'}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-[var(--radius-lg)] border-[3px] border-[#2B1D0E] shadow-[0_18px_40px_-22px_rgba(92,64,20,0.6)] bg-[var(--bg-surface)]">
        <div
          onClick={spawn}
          className="relative cursor-pointer select-none"
          role="img"
          aria-label={`Ilustrasi kartun: ${S.title}`}
        >
          <svg key={`${scene}-${time}`} viewBox="0 0 900 420" className="block w-full h-auto c-pop aspect-[900/600] sm:aspect-[900/420]" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <SceneFn t={time} />
          </svg>
          <span className="absolute left-3 top-3 max-w-[calc(100%-24px)] inline-flex items-center gap-1.5 rounded-full bg-white/95 border-2 border-[#2B1D0E] px-3 py-1 text-[11px] font-extrabold text-[#2B1D0E]">
            <MousePointerClick className="w-3.5 h-3.5" aria-hidden="true" />
            {S.hint}
          </span>
          {stickers.map((k) => (
            <span key={k.id} className="c-sticker text-2xl sm:text-3xl" style={{ left: `${k.x}%`, top: `${k.y}%`, color: '#E13438', textShadow: '0 2px 0 #fff' }}>
              {k.text}
            </span>
          ))}
        </div>
        <div className="border-t-[3px] border-[#2B1D0E] bg-[var(--bg-surface)] p-5 sm:px-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg sm:text-xl font-extrabold text-[var(--text-main)]">{S.title}</h3>
            <p className="text-sm text-[var(--text-muted)] mt-0.5 max-w-[60ch]">{S.desc}</p>
          </div>
          <Link to={S.link.to} className="btn-fx shrink-0 inline-flex items-center gap-2 min-h-[44px] px-4 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--primary-text)] text-sm font-bold">
            {S.link.label}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="h-1.5 bg-[var(--bg-elevated)]" aria-hidden="true">
          <div className="h-full bg-gradient-to-r from-[#EDB717] to-[#E13438] transition-all duration-500" style={{ width: `${((scene + 1) / SCENES.length) * 100}%` }} />
        </div>
      </div>
      <p className="mt-3 text-xs text-[var(--text-faint)]">Ilustrasi kartun, bukan foto atau jadwal kegiatan.</p>
    </div>
  )
}
