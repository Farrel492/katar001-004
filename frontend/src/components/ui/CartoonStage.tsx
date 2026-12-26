import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Sprout, Trophy, Music, Users, Sun, Sunset, Moon, Play, Pause, ArrowRight, MousePointerClick, Flag, MoonStar, Store, HeartPulse } from 'lucide-react'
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

interface Variant { label: string; title: string; desc: string; hint: string; stickers: string[] }
interface SceneMeta {
  key: string; label: string; Icon: typeof Sun; title: string; desc: string; hint: string; stickers: string[]
  link: { to: string; label: string }; time?: TimeOfDay; variants?: Variant[]
}

const SCENES: SceneMeta[] = [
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
    key: 'agustus', label: '17 Agustus', Icon: Flag, title: 'Semarak Hari Kemerdekaan',
    desc: 'Lomba-lomba 17 Agustus yang ditunggu seluruh warga, dari panjat pinang sampai tarik tambang.',
    hint: 'Klik panggung untuk mengibarkan semangat!', stickers: ['🇮🇩', 'MERDEKA!', '🚩', '🏅', 'HOREE!'],
    link: { to: '/dokumentasi', label: 'Lihat dokumentasi' },
    variants: [
      { label: 'Panjat Pinang', title: 'Panjat pinang: kompak sampai puncak', desc: 'Tim saling menopang memanjat tiang licin demi hadiah di puncak. Seru, lucu, dan penuh sorak warga.', hint: 'Klik panggung untuk menyemangati!', stickers: ['💪', 'AYO!', '🎁', '🇮🇩', 'HOREE!'] },
      { label: 'Balap Karung', title: 'Balap karung: lompat sekuat tenaga', desc: 'Berlomba melompat dalam karung menuju garis finis, jatuh bangun pun tetap tertawa.', hint: 'Klik panggung untuk memberi semangat!', stickers: ['🏃', 'CEPAT!', '🏁', '😂', '🇮🇩'] },
      { label: 'Tarik Tambang', title: 'Tarik tambang: kekuatan kebersamaan', desc: 'Dua regu adu kuat menarik tambang. Siapa yang paling kompak, dialah juaranya.', hint: 'Klik panggung untuk ikut menarik!', stickers: ['💪', 'TARIK!', '🔥', '🏆', '🇮🇩'] },
    ],
  },
  {
    key: 'ramadan', label: 'Ramadan', Icon: MoonStar, title: 'Berbagi takjil di bulan suci',
    desc: 'Bagi takjil, buka puasa bersama, dan kegiatan keagamaan yang mempererat warga.',
    hint: 'Klik panggung untuk berbagi kebaikan!', stickers: ['🌙', '⭐', '❤️', '🤲', 'BERKAH!'],
    link: { to: '/agenda', label: 'Lihat agenda kegiatan' }, time: 'sore',
  },
  {
    key: 'bazar', label: 'Bazar Warga', Icon: Store, title: 'Bazar dan UMKM warga',
    desc: 'Lapak jajanan, kerajinan, dan tanaman karya warga yang menggerakkan usaha di lingkungan sendiri.',
    hint: 'Klik panggung untuk belanja!', stickers: ['🛍️', '🍰', '🪴', '💰', 'LARIS!'],
    link: { to: '/agenda', label: 'Lihat agenda kegiatan' },
  },
  {
    key: 'sehat', label: 'Bakti Sehat', Icon: HeartPulse, title: 'Donor darah dan cek kesehatan',
    desc: 'Aksi donor darah dan pemeriksaan kesehatan gratis, kecil bagi kita, besar artinya bagi sesama.',
    hint: 'Klik panggung untuk berbagi kasih!', stickers: ['❤️', '🩸', '💉', '🙏', 'TERIMA KASIH!'],
    link: { to: '/dokumentasi', label: 'Lihat dokumentasi' },
  },
  {
    key: 'musyawarah', label: 'Aspirasi', Icon: Users, title: 'Suara warga didengar',
    desc: 'Punya usulan untuk lingkungan? Sampaikan lewat kanal aspirasi, tanpa perlu masuk akun.',
    hint: 'Klik panggung untuk mengirim usulan!', stickers: ['💬', '📮', '💡', '👍', 'USUL!'],
    link: { to: '/aspirasi', label: 'Kirim aspirasi' },
  },
]

type Hat = 'peci' | 'hijab' | 'topi' | 'perawat' | 'ikat'

/** Tokoh kartun sederhana berjaket emas/merah khas Karang Taruna. */
function Person({ x, y, s = 1, jacket = GOLD, hair = INK, skin = '#F6C9A0', cls = 'c-bounce', delay = 0, flip = false, hat, hatColor = '#7C3AED', legs = true, children }: {
  x: number; y: number; s?: number; jacket?: string; hair?: string; skin?: string; cls?: string; delay?: number; flip?: boolean
  hat?: Hat; hatColor?: string; legs?: boolean; children?: ReactNode
}) {
  return (
    <g transform={`translate(${x},${y}) scale(${(flip ? -1 : 1) * s},${s})`}>
      <g className={cn('cg', cls)} style={{ animationDelay: `${delay}s` }}>
        {legs && (
          <>
            <line x1="-7" y1="62" x2="-9" y2="84" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <line x1="7" y1="62" x2="9" y2="84" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <ellipse cx="-10" cy="85" rx="7" ry="3.4" fill={INK} />
            <ellipse cx="10" cy="85" rx="7" ry="3.4" fill={INK} />
          </>
        )}
        <rect x="-15" y="26" width="30" height="38" rx="12" fill={jacket} stroke={INK} strokeWidth="2.8" />
        <path d="M0 28 V62" stroke={jacket === GOLD ? RED : GOLD} strokeWidth="3" />
        {hat === 'hijab' && (
          <path d="M-22 12 Q-23 -16 0 -17 Q23 -16 22 12 Q22 32 13 38 H-13 Q-22 32 -22 12Z" fill={hatColor} stroke={INK} strokeWidth="2.6" />
        )}
        <circle cx="0" cy="9" r="18" fill={skin} stroke={INK} strokeWidth="2.8" />
        {hat !== 'hijab' && <path d="M-18 6 Q0 -18 18 6 Q0 -2 -18 6Z" fill={hair} stroke={INK} strokeWidth="2" />}
        {hat === 'hijab' && <path d="M-17 4 Q0 -10 17 4 Q0 -2 -17 4Z" fill={hatColor} stroke={INK} strokeWidth="2" />}
        {hat === 'peci' && <path d="M-14 -2 Q0 -16 14 -2 L13 4 H-13Z" fill="#1C1917" stroke={INK} strokeWidth="2" strokeLinejoin="round" />}
        {hat === 'topi' && (
          <>
            <path d="M-18 4 Q0 -20 18 4Z" fill={RED} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M8 3 H30" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          </>
        )}
        {hat === 'perawat' && (
          <>
            <path d="M-14 0 L-12 -14 H12 L14 0Z" fill="#fff" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M0 -12 V-3 M-4.5 -7.5 H4.5" stroke={RED} strokeWidth="2.4" strokeLinecap="round" />
          </>
        )}
        {hat === 'ikat' && (
          <>
            <path d="M-18 2 Q0 -3 18 2" stroke={RED} strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M18 2 l9 -3 M18 2 l8 6" stroke={RED} strokeWidth="3" strokeLinecap="round" />
          </>
        )}
        <g className="cg c-blink">
          <circle cx="-6" cy="11" r="2.3" fill={INK} />
          <circle cx="6" cy="11" r="2.3" fill={INK} />
        </g>
        <circle cx="-11" cy="16" r="2.6" fill="#F9A8A8" opacity=".6" />
        <circle cx="11" cy="16" r="2.6" fill="#F9A8A8" opacity=".6" />
        <path d="M-5 18 Q0 23 5 18" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        {children}
      </g>
    </g>
  )
}

/** Rangkaian bendera segitiga merah-putih yang berkibar. */
function Bunting({ x1, y1, x2, y2, sag = 26, n = 11, colors = [RED, '#fff'] }: { x1: number; y1: number; x2: number; y2: number; sag?: number; n?: number; colors?: string[] }) {
  const cx = (x1 + x2) / 2
  const cy = (y1 + y2) / 2 + sag * 2
  const pts = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n
    return { x: (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t ** 2 * x2, y: (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t ** 2 * y2 }
  })
  return (
    <g>
      <path d={`M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`} fill="none" stroke={INK} strokeWidth="2.2" />
      {pts.map((p, i) => (
        <path key={i} className="cg c-flutter" style={{ animationDelay: `${i * 0.18}s` }} d={`M${p.x - 9} ${p.y} L${p.x + 9} ${p.y} L${p.x} ${p.y + 20}Z`}
          fill={colors[i % colors.length]} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      ))}
    </g>
  )
}

/** Tiang dengan bendera Merah Putih. */
function FlagPole({ x, y, h = 150 }: { x: number; y: number; h?: number }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <line x1="0" y1="0" x2="0" y2={h} stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <circle cx="0" cy="-2" r="4.5" fill={GOLD} stroke={INK} strokeWidth="2" />
      <g className="cg c-flap">
        <rect x="2" y="2" width="66" height="22" fill={RED} stroke={INK} strokeWidth="2.4" />
        <rect x="2" y="24" width="66" height="22" fill="#fff" stroke={INK} strokeWidth="2.4" />
      </g>
    </g>
  )
}

/** Burung kecil di langit. */
function Birds() {
  return (
    <g className="cg c-fly" opacity=".85">
      {[[300, 90], [330, 74], [362, 96]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y} q8 -9 16 0 q8 -9 16 0`} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      ))}
    </g>
  )
}

/** Balon melayang. */
function Balloon({ x, y, color = RED, delay = 0 }: { x: number; y: number; color?: string; delay?: number }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <g className="cg c-float" style={{ animationDelay: `${delay}s` }}>
        <path d="M0 40 Q-3 54 2 66" fill="none" stroke={INK} strokeWidth="1.8" />
        <ellipse cx="0" cy="18" rx="15" ry="20" fill={color} stroke={INK} strokeWidth="2.4" />
        <path d="M-3 38 l3 5 l3 -5Z" fill={color} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M-7 8 Q-9 14 -7 20" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".7" />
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
      {!p.night && <Birds />}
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
      {[[60, 392], [190, 404], [330, 398], [480, 406], [640, 396], [770, 404], [860, 392]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y} l-5 -12 M${x} ${y} l0 -15 M${x} ${y} l5 -12`} fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" opacity=".55" />
      ))}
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
      <Person x={300} y={278} jacket={RED} hair="#5B3A1A" delay={0.7} hat="topi">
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
      <Person x={410} y={304} jacket={RED} hair="#5B3A1A" delay={0.5} hat="hijab" hatColor="#A78BFA" />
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

/** Gapura 17 Agustus di sisi kiri. */
function Gapura() {
  return (
    <g transform="translate(30,170)">
      {[0, 110].map((dx) => (
        <g key={dx}>
          <rect x={dx} y="30" width="26" height="170" fill="#fff" stroke={INK} strokeWidth="3" />
          {[0, 1, 2, 3].map((i) => <rect key={i} x={dx} y={30 + i * 42} width="26" height="21" fill={RED} stroke={INK} strokeWidth="2" />)}
        </g>
      ))}
      <rect x="-8" y="0" width="152" height="40" rx="8" fill={RED} stroke={INK} strokeWidth="3" />
      <text x="68" y="19" fontFamily="inherit" fontSize="11" fontWeight="800" fill="#fff" textAnchor="middle">DIRGAHAYU</text>
      <text x="68" y="33" fontFamily="inherit" fontSize="12" fontWeight="800" fill={GOLD} textAnchor="middle">17 AGUSTUS</text>
    </g>
  )
}

function SceneAgustus({ t, v }: { t: TimeOfDay; v: number }) {
  return (
    <>
      <Sky t={t} />
      <Hills t={t} />
      <Bunting x1={0} y1={14} x2={900} y2={14} sag={22} n={22} />
      <Gapura />
      <FlagPole x={858} y={150} h={230} />
      {v === 0 && <PanjatPinang />}
      {v === 1 && <BalapKarung />}
      {v === 2 && <TarikTambang />}
    </>
  )
}

function PanjatPinang() {
  const stack = [300, 262, 224, 186]
  return (
    <>
      {/* penonton */}
      <Person x={250} y={290} s={0.85} jacket={RED} hair="#5B3A1A" cls="c-cheer" hat="ikat"><line x1="-15" y1="34" x2="-30" y2="8" stroke={INK} strokeWidth="5" strokeLinecap="round" /><line x1="15" y1="34" x2="30" y2="8" stroke={INK} strokeWidth="5" strokeLinecap="round" /></Person>
      <Person x={335} y={296} s={0.85} jacket={GOLD} cls="c-cheer" delay={0.3} hat="hijab" hatColor="#F472B6"><line x1="-15" y1="34" x2="-28" y2="10" stroke={INK} strokeWidth="5" strokeLinecap="round" /></Person>
      <Person x={600} y={292} s={0.85} jacket={GOLD} hair="#5B3A1A" cls="c-cheer" delay={0.5} flip hat="peci"><line x1="-15" y1="34" x2="-30" y2="8" stroke={INK} strokeWidth="5" strokeLinecap="round" /><line x1="15" y1="34" x2="30" y2="8" stroke={INK} strokeWidth="5" strokeLinecap="round" /></Person>
      <Person x={690} y={298} s={0.8} jacket={RED} cls="c-cheer" delay={0.8} flip hat="topi"><line x1="-15" y1="34" x2="-28" y2="12" stroke={INK} strokeWidth="5" strokeLinecap="round" /></Person>
      {/* tiang pinang */}
      <rect x="441" y="112" width="18" height="268" rx="5" fill="#A16207" stroke={INK} strokeWidth="3" />
      {[140, 190, 240, 290, 340].map((y) => <path key={y} d={`M441 ${y} L459 ${y + 14}`} stroke="#FDE68A" strokeWidth="5" />)}
      {/* palang hadiah */}
      <line x1="372" y1="112" x2="528" y2="112" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      {[[384, RED], [414, GOLD], [486, GOLD], [516, RED]].map(([x, c], i) => (
        <g key={i} className="cg c-sway" style={{ transformOrigin: '50% 0%', animationDelay: `${i * 0.4}s` }}>
          <line x1={Number(x)} y1="112" x2={Number(x)} y2="132" stroke={INK} strokeWidth="2" />
          <rect x={Number(x) - 11} y="132" width="22" height="20" rx="3" fill={String(c)} stroke={INK} strokeWidth="2.4" />
          <path d={`M${Number(x)} 132 V152 M${Number(x) - 11} 142 H${Number(x) + 11}`} stroke="#fff" strokeWidth="2" />
        </g>
      ))}
      <rect x="402" y="78" width="96" height="22" rx="6" fill="#fff" stroke={INK} strokeWidth="2.4" />
      <text x="450" y="94" fontFamily="inherit" fontSize="12" fontWeight="800" fill={RED} textAnchor="middle">HADIAH!</text>
      {/* tumpukan pemanjat */}
      {stack.map((y, i) => (
        <Person key={y} x={450} y={y} s={0.65} jacket={i % 2 ? RED : GOLD} hair={i % 2 ? '#5B3A1A' : INK} cls={i === 3 ? 'c-climb' : 'c-sway'} delay={i * 0.25} hat={i === 3 ? 'ikat' : undefined}>
          {i === 3 && (
            <>
              <line x1="-14" y1="34" x2="-10" y2="-30" stroke={INK} strokeWidth="6" strokeLinecap="round" />
              <line x1="14" y1="34" x2="10" y2="-30" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            </>
          )}
        </Person>
      ))}
    </>
  )
}

function BalapKarung() {
  const racers: { x: number; y: number; s: number; jacket: string; d: number; hat?: Hat }[] = [
    { x: 250, y: 276, s: 0.8, jacket: GOLD, d: 0, hat: 'ikat' },
    { x: 330, y: 292, s: 0.9, jacket: RED, d: 0.25, hat: 'topi' },
    { x: 410, y: 308, s: 1, jacket: GOLD, d: 0.5 },
  ]
  return (
    <>
      {/* garis start & finis */}
      <path d="M210 330 L240 412" stroke="#fff" strokeWidth="5" />
      <text x="190" y="322" fontFamily="inherit" fontSize="13" fontWeight="800" fill={INK}>START</text>
      <g transform="translate(700,214)">
        <line x1="0" y1="0" x2="0" y2="170" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <line x1="150" y1="0" x2="150" y2="170" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <rect x="0" y="0" width="150" height="36" fill="#fff" stroke={INK} strokeWidth="3" />
        {Array.from({ length: 15 }).map((_, i) => <rect key={i} x={i * 10} y={i % 2 ? 0 : 18} width="10" height="18" fill={INK} />)}
        <rect x="0" y="0" width="150" height="36" fill="none" stroke={INK} strokeWidth="3" />
        <text x="75" y="58" fontFamily="inherit" fontSize="14" fontWeight="800" fill={RED} textAnchor="middle" stroke="#fff" strokeWidth="3" paintOrder="stroke">FINISH</text>
      </g>
      {/* pemain */}
      {racers.map((r) => (
        <g key={r.x} className="cg c-dash" style={{ animationDelay: `${r.d}s` }}>
          <Person x={r.x} y={r.y} s={r.s} jacket={r.jacket} cls="c-hop" delay={r.d} legs={false} hat={r.hat}>
            <line x1="-15" y1="34" x2="-27" y2="16" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <line x1="15" y1="34" x2="27" y2="16" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <path d="M-17 54 L-20 98 Q0 108 20 98 L17 54Z" fill="#CDA663" stroke={INK} strokeWidth="2.8" strokeLinejoin="round" />
            <path d="M-16 58 Q0 66 16 58" fill="none" stroke={INK} strokeWidth="2.4" />
            <path d="M-8 76 l16 0 M-9 86 l18 0" stroke="#A47B3B" strokeWidth="2" />
          </Person>
        </g>
      ))}
      {/* wasit */}
      <Person x={668} y={282} s={0.9} jacket="#fff" hair="#5B3A1A" cls="c-cheer" hat="topi" flip>
        <line x1="-15" y1="34" x2="-30" y2="6" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <rect x="-62" y="-6" width="36" height="22" fill={RED} stroke={INK} strokeWidth="2.4" />
      </Person>
      <Balloon x={560} y={150} color={GOLD} />
      <Balloon x={590} y={160} color={RED} delay={0.8} />
    </>
  )
}

function TarikTambang() {
  const arm = (
    <>
      <line x1="12" y1="36" x2="40" y2="54" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <line x1="-12" y1="36" x2="18" y2="56" stroke={INK} strokeWidth="5" strokeLinecap="round" />
    </>
  )
  const left = [260, 335, 410]
  const right = [490, 565, 640]
  return (
    <>
      <path d="M450 322 V412" stroke="#fff" strokeWidth="3" strokeDasharray="8 7" />
      <g className="cg c-tug">
        {/* tali */}
        <path d="M250 330 Q450 346 650 330" fill="none" stroke="#B7791F" strokeWidth="8" strokeLinecap="round" />
        <path d="M250 330 Q450 346 650 330" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="4 6" />
        <path d="M440 336 L460 336 L456 358 L444 358Z" fill={RED} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        {left.map((x, i) => (
          <g key={x} transform={`rotate(-13 ${x} 360)`}>
            <Person x={x} y={262 + i * 4} s={0.95} jacket={GOLD} cls="c-sway" delay={i * 0.2} hat={i === 0 ? 'ikat' : undefined} hair={i === 1 ? '#5B3A1A' : INK}>{arm}</Person>
          </g>
        ))}
        {right.map((x, i) => (
          <g key={x} transform={`rotate(13 ${x} 360)`}>
            <Person x={x} y={262 + (2 - i) * 4} s={0.95} jacket={RED} cls="c-sway" delay={i * 0.2} flip hat={i === 2 ? 'topi' : undefined} hair={i === 0 ? '#5B3A1A' : INK}>{arm}</Person>
          </g>
        ))}
      </g>
      {/* penyemangat */}
      <Person x={120} y={296} s={0.8} jacket={RED} cls="c-cheer" hat="hijab" hatColor="#34D399"><line x1="15" y1="34" x2="30" y2="6" stroke={INK} strokeWidth="5" strokeLinecap="round" /></Person>
      <Balloon x={760} y={150} color={RED} delay={0.4} />
      <Balloon x={790} y={165} color={GOLD} delay={1.1} />
    </>
  )
}

function SceneRamadan({ t }: { t: TimeOfDay }) {
  const night = PALETTE[t].night
  return (
    <>
      <Sky t={t} />
      {/* bulan sabit besar */}
      <g transform="translate(150,80)">
        <g className="cg c-float">
          <path d="M14 -32 A34 34 0 1 0 14 32 A27 27 0 1 1 14 -32Z" fill="#FEF08A" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M44 -20 l4 9 l9 4 l-9 4 l-4 9 l-4 -9 l-9 -4 l9 -4Z" fill={GOLD} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </g>
      </g>
      <Hills t={t} />
      {/* masjid */}
      <g transform="translate(40,150)">
        <rect x="70" y="120" width="170" height="106" fill="#FFF3D1" stroke={INK} strokeWidth="3" />
        <path d="M80 120 Q155 20 230 120Z" fill="#2F9E5B" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <line x1="155" y1="42" x2="155" y2="18" stroke={INK} strokeWidth="3" />
        <path d="M155 18 a8 8 0 1 0 6 12 a6 6 0 1 1 -6 -12Z" fill={GOLD} stroke={INK} strokeWidth="2" />
        <path d="M130 226 V168 Q155 140 180 168 V226Z" fill="#B7791F" stroke={INK} strokeWidth="3" />
        {[0, 1].map((i) => (
          <g key={i} transform={`translate(${i ? 244 : 20},0)`}>
            <rect x="0" y="52" width="26" height="174" fill="#fff" stroke={INK} strokeWidth="3" />
            <path d="M-3 52 L13 14 L29 52Z" fill={RED} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
            <rect x="8" y="76" width="10" height="18" rx="5" fill={night ? '#FEF08A' : '#BAE6FD'} stroke={INK} strokeWidth="2" />
          </g>
        ))}
      </g>
      {/* lampion */}
      {[330, 400, 470, 700].map((x, i) => (
        <g key={x} transform={`translate(${x},${i === 3 ? 80 : 60 + (i % 2) * 18})`}>
          <line y1="-60" y2="0" stroke={INK} strokeWidth="2" />
          <g className="cg c-lantern" style={{ animationDelay: `${i * 0.35}s` }}>
            <ellipse cy="16" rx="13" ry="17" fill={i % 2 ? GOLD : RED} stroke={INK} strokeWidth="2.4" />
            <line x1="0" y1="-1" x2="0" y2="33" stroke={INK} strokeWidth="1.6" opacity=".5" />
          </g>
        </g>
      ))}
      {/* meja takjil */}
      <g transform="translate(470,288)">
        <rect x="0" y="22" width="300" height="14" rx="4" fill={RED} stroke={INK} strokeWidth="3" />
        <path d="M0 36 H300 L290 74 H10Z" fill="#FFF3D1" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <text x="150" y="62" fontFamily="inherit" fontSize="15" fontWeight="800" fill={RED} textAnchor="middle">BAGI TAKJIL</text>
        {[28, 62, 96].map((x) => (
          <g key={x}>
            <path d={`M${x} 2 H${x + 20} L${x + 17} 22 H${x + 3}Z`} fill="#FB923C" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            <rect x={x + 3} y="2" width="14" height="5" fill="#FDE68A" />
          </g>
        ))}
        <ellipse cx="190" cy="16" rx="26" ry="8" fill="#fff" stroke={INK} strokeWidth="2.4" />
        {[176, 190, 204].map((x) => <ellipse key={x} cx={x} cy="11" rx="6" ry="4.4" fill="#7C2D12" stroke={INK} strokeWidth="1.8" />)}
        <rect x="240" y="-8" width="40" height="30" rx="4" fill="#FDE68A" stroke={INK} strokeWidth="2.4" />
        <text x="260" y="12" fontSize="14" textAnchor="middle">🍉</text>
      </g>
      <Person x={520} y={236} s={0.95} jacket={GOLD} cls="c-bounce" hat="peci" />
      <Person x={625} y={238} s={0.95} jacket={RED} cls="c-bounce" delay={0.6} hat="hijab" hatColor="#34D399" />
      <Person x={360} y={308} s={0.82} jacket={RED} hair="#5B3A1A" cls="c-cheer" delay={0.4} hat="hijab" hatColor="#A78BFA" />
      <Person x={420} y={322} s={0.6} jacket={GOLD} cls="c-cheer" delay={0.9} />
      <text className="c-note" x="545" y="224" fontSize="26" fill={RED} stroke={INK} strokeWidth="1">♥</text>
      <text className="c-note" style={{ animationDelay: '1.6s' }} x="650" y="224" fontSize="22" fill={RED} stroke={INK} strokeWidth="1">♥</text>
      <Tree x={845} y={235} s={0.7} delay={0.5} />
    </>
  )
}

function Stall({ x, awning, label, children }: { x: number; awning: string; label: string; children: ReactNode }) {
  return (
    <g transform={`translate(${x},210)`}>
      <rect x="6" y="40" width="8" height="126" fill="#92400E" stroke={INK} strokeWidth="2.4" />
      <rect x="186" y="40" width="8" height="126" fill="#92400E" stroke={INK} strokeWidth="2.4" />
      <rect x="12" y="62" width="176" height="76" fill="#FFF8E6" stroke={INK} strokeWidth="2.6" />
      <path d="M-4 42 H204 L196 4 H4Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      {[0, 2, 4, 6].map((i) => <path key={i} d={`M${4 + i * 24.5} 4 H${4 + (i + 1) * 24.5} L${-4 + (i + 1) * 26} 42 H${-4 + i * 26}Z`} fill={awning} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />)}
      <path d="M-4 42 q12 14 25 0 q12 14 25 0 q12 14 25 0 q12 14 25 0 q12 14 25 0 q12 14 25 0 q12 14 25 0 q12 14 25 0" fill={awning} stroke={INK} strokeWidth="2.2" />
      <rect x="0" y="116" width="200" height="22" rx="4" fill="#B7791F" stroke={INK} strokeWidth="3" />
      <rect x="62" y="-14" width="76" height="20" rx="6" fill={GOLD} stroke={INK} strokeWidth="2.4" />
      <text x="100" y="0" fontFamily="inherit" fontSize="10.5" fontWeight="800" fill={INK} textAnchor="middle">{label}</text>
      {children}
    </g>
  )
}

function SceneBazar({ t }: { t: TimeOfDay }) {
  return (
    <>
      <Sky t={t} />
      <Hills t={t} />
      <Bunting x1={0} y1={16} x2={900} y2={16} sag={20} n={20} colors={[GOLD, RED, '#fff']} />
      <text x="450" y="64" fontFamily="inherit" fontSize="22" fontWeight="800" fill={RED} stroke="#fff" strokeWidth="5" paintOrder="stroke" textAnchor="middle">BAZAR WARGA</text>
      <Stall x={40} awning={RED} label="JAJANAN">
        {[28, 64, 100, 136].map((x, i) => (
          <g key={x}>
            <ellipse cx={x + 12} cy="112" rx="15" ry="6" fill="#fff" stroke={INK} strokeWidth="2" />
            <path d={`M${x} 112 q0 -22 12 -22 q12 0 12 22Z`} fill={i % 2 ? '#FBCFE8' : '#FDE68A'} stroke={INK} strokeWidth="2.2" />
            <circle cx={x + 12} cy="88" r="3.4" fill={RED} stroke={INK} strokeWidth="1.6" />
          </g>
        ))}
      </Stall>
      <Stall x={350} awning={GOLD} label="KERAJINAN">
        {[24, 70, 116].map((x, i) => (
          <g key={x}>
            <path d={`M${x} 112 L${x + 4} 84 H${x + 30} L${x + 34} 112Z`} fill={i === 1 ? '#34D399' : '#FB923C'} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            <path d={`M${x + 4} 94 H${x + 30} M${x + 3} 102 H${x + 31}`} stroke="#fff" strokeWidth="2" />
          </g>
        ))}
        <path d="M160 112 q8 -30 12 -4 q4 -26 12 4" fill="none" stroke={INK} strokeWidth="2.4" />
      </Stall>
      <Stall x={660} awning="#2F9E5B" label="TANAMAN">
        {[22, 66, 110, 150].map((x, i) => (
          <g key={x}>
            <path d={`M${x} 114 L${x + 4} 98 H${x + 26} L${x + 30} 114Z`} fill="#B45309" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
            <g className="cg c-sway" style={{ animationDelay: `${i * 0.4}s` }}>
              <path d={`M${x + 15} 98 q-14 -6 -12 -22 q12 2 12 22 q14 -10 16 -26 q-14 6 -16 26`} fill="#44B56E" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
            </g>
          </g>
        ))}
      </Stall>
      {/* penjual & pembeli */}
      <Person x={118} y={252} s={0.7} jacket={GOLD} cls="c-bounce" hat="topi" />
      <Person x={428} y={252} s={0.7} jacket={RED} cls="c-bounce" delay={0.5} hat="hijab" hatColor="#F472B6" />
      <Person x={738} y={252} s={0.7} jacket={GOLD} hair="#5B3A1A" cls="c-bounce" delay={0.9} hat="peci" />
      <Person x={250} y={306} s={0.85} jacket={RED} hair="#5B3A1A" cls="c-sway" delay={0.2}>
        <path d="M18 36 l16 8 l-4 24 h-22 l-2 -22Z" fill={GOLD} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      </Person>
      <Person x={560} y={310} s={0.85} jacket={GOLD} cls="c-sway" delay={0.7} flip hat="hijab" hatColor="#A78BFA">
        <path d="M18 36 l16 8 l-4 24 h-22 l-2 -22Z" fill="#34D399" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      </Person>
      <g transform="translate(270,262)"><g className="cg c-speak">
        <path d="M0 0h54a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8H22l-12 10v-10H0a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z" fill="#fff" stroke={INK} strokeWidth="2.4" />
        <text x="28" y="22" fontFamily="inherit" fontSize="12" fontWeight="800" fill={RED} textAnchor="middle">Murah!</text>
      </g></g>
      <Balloon x={330} y={100} color={RED} />
      <Balloon x={620} y={96} color={GOLD} delay={1} />
    </>
  )
}

function SceneSehat({ t }: { t: TimeOfDay }) {
  return (
    <>
      <Sky t={t} />
      <Hills t={t} />
      {/* tenda */}
      <rect x="150" y="196" width="540" height="174" fill="#FFF8E6" stroke={INK} strokeWidth="3" />
      {Array.from({ length: 9 }).map((_, i) => (
        <path key={i} d={`M${120 + i * 70} 196 L${430} 92 L${120 + (i + 1) * 70} 196Z`} fill={i % 2 ? '#fff' : RED} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      ))}
      <circle cx="430" cy="92" r="6" fill={GOLD} stroke={INK} strokeWidth="2.2" />
      <rect x="320" y="206" width="220" height="38" rx="9" fill="#fff" stroke={INK} strokeWidth="3" />
      <circle cx="346" cy="225" r="13" fill={RED} stroke={INK} strokeWidth="2.4" />
      <path d="M346 218 V232 M339 225 H353" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <text x="450" y="231" fontFamily="inherit" fontSize="16" fontWeight="800" fill={RED} textAnchor="middle">DONOR DARAH</text>
      {/* dua ranjang */}
      {[190, 400].map((x, bi) => (
        <g key={x} transform={`translate(${x},300)`}>
          <rect x="0" y="22" width="190" height="14" rx="5" fill="#E5E7EB" stroke={INK} strokeWidth="3" />
          <line x1="14" y1="36" x2="14" y2="68" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <line x1="176" y1="36" x2="176" y2="68" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <rect x="6" y="14" width="40" height="12" rx="6" fill="#fff" stroke={INK} strokeWidth="2.4" />
          {/* pendonor berbaring */}
          <circle cx="26" cy="-2" r="14" fill="#F6C9A0" stroke={INK} strokeWidth="2.6" />
          <path d="M12 -6 Q26 -20 40 -6 Q26 -10 12 -6Z" fill={bi ? '#5B3A1A' : INK} />
          <g className="cg c-blink"><circle cx="21" cy="-1" r="1.9" fill={INK} /><circle cx="31" cy="-1" r="1.9" fill={INK} /></g>
          <path d="M22 5 Q26 9 30 5" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <rect x="40" y="0" width="108" height="26" rx="12" fill={bi ? RED : GOLD} stroke={INK} strokeWidth="2.8" />
          <rect x="148" y="8" width="38" height="16" rx="7" fill="#fff" stroke={INK} strokeWidth="2.4" />
          {/* selang & kantong darah */}
          <path d="M126 8 Q150 -30 164 -54" fill="none" stroke={RED} strokeWidth="2.6" />
          <line x1="168" y1="-120" x2="168" y2="22" stroke={INK} strokeWidth="3" />
          <line x1="150" y1="-118" x2="186" y2="-118" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d="M156 -116 H180 V-82 Q168 -72 156 -82Z" fill={RED} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M162 -104 H174" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".7" />
          <path className="c-drip" style={{ animationDelay: `${bi * 0.9}s` }} d="M168 -68 q-4 7 0 9 q4 -2 0 -9Z" fill={RED} />
        </g>
      ))}
      {/* perawat & pengantre */}
      <Person x={340} y={274} s={0.9} jacket="#fff" cls="c-bounce" hat="perawat" hair="#5B3A1A" />
      <Person x={745} y={290} s={0.85} jacket={GOLD} cls="c-sway" delay={0.4} hat="ikat" />
      <Person x={805} y={298} s={0.8} jacket={RED} cls="c-sway" delay={0.9} flip hat="hijab" hatColor="#F472B6" />
      <Person x={90} y={296} s={0.85} jacket={RED} cls="c-cheer" hat="topi"><line x1="15" y1="34" x2="30" y2="6" stroke={INK} strokeWidth="5" strokeLinecap="round" /></Person>
      <Balloon x={95} y={130} color={RED} />
      <Balloon x={130} y={146} color="#fff" delay={1.2} />
      <text className="c-note" x="160" y="250" fontSize="28" fill={RED} stroke={INK} strokeWidth="1">♥</text>
      <text className="c-note" style={{ animationDelay: '1.4s' }} x="610" y="190" fontSize="24" fill={RED} stroke={INK} strokeWidth="1">♥</text>
    </>
  )
}

type SceneProps = { t: TimeOfDay; v: number }
const SCENE_FNS: Record<string, (p: SceneProps) => ReactNode> = {
  bakti: ({ t }) => <SceneBakti t={t} />,
  olahraga: ({ t }) => <SceneOlahraga t={t} />,
  kesenian: ({ t }) => <SceneKesenian t={t} />,
  agustus: SceneAgustus,
  ramadan: ({ t }) => <SceneRamadan t={t} />,
  bazar: ({ t }) => <SceneBazar t={t} />,
  sehat: ({ t }) => <SceneSehat t={t} />,
  musyawarah: ({ t }) => <SceneMusyawarah t={t} />,
}

interface Sticker { id: number; x: number; y: number; text: string }

export function CartoonStage({ className }: { className?: string }) {
  const [scene, setScene] = useState(0)
  const [variant, setVariant] = useState(0)
  const [time, setTime] = useState<TimeOfDay>('pagi')
  const [auto, setAuto] = useState(false)
  const [stickers, setStickers] = useState<Sticker[]>([])
  const idRef = useRef(0)
  const base = SCENES[scene]
  const V = base.variants?.[variant]
  const S = { ...base, ...(V ?? {}) }
  const SceneFn = SCENE_FNS[base.key]

  const goScene = useCallback((i: number, v = 0) => {
    setScene(i)
    setVariant(v)
    const tm = SCENES[i].time
    if (tm) setTime(tm)
  }, [])

  useEffect(() => {
    if (!auto) return
    const id = window.setInterval(() => {
      const cur = SCENES[scene]
      if (cur.variants && variant < cur.variants.length - 1) setVariant(variant + 1)
      else goScene((scene + 1) % SCENES.length)
    }, 6000)
    return () => window.clearInterval(id)
  }, [auto, scene, variant, goScene])

  const spawn = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const items = S.stickers
    const text = items[Math.floor(Math.random() * items.length)]
    const id = ++idRef.current
    setStickers((st) => [...st.slice(-8), { id, x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, text }])
    window.setTimeout(() => setStickers((st) => st.filter((k) => k.id !== id)), 1500)
  }, [S.stickers])

  const times: { k: TimeOfDay; label: string; Icon: typeof Sun }[] = [
    { k: 'pagi', label: 'Pagi', Icon: Sun },
    { k: 'sore', label: 'Sore', Icon: Sunset },
    { k: 'malam', label: 'Malam', Icon: Moon },
  ]

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div role="tablist" aria-label="Pilih adegan" className="flex w-full gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x [scrollbar-width:thin]">
          {SCENES.map((sc, i) => (
            <button
              key={sc.key}
              role="tab"
              aria-selected={i === scene}
              onClick={() => { goScene(i); setAuto(false) }}
              className={cn(
                'btn-fx inline-flex shrink-0 snap-start items-center gap-2 min-h-[44px] px-4 rounded-full border text-sm font-bold cursor-pointer whitespace-nowrap',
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
        <div className="flex min-h-[40px] flex-wrap items-center gap-2" role="group" aria-label="Pilih lomba">
          {base.variants?.map((vr, i) => (
            <button
              key={vr.label}
              onClick={() => { setVariant(i); setAuto(false) }}
              aria-pressed={i === variant}
              className={cn('min-h-[40px] rounded-full border px-3.5 text-xs font-bold cursor-pointer transition-colors',
                i === variant ? 'bg-[var(--text-main)] border-[var(--text-main)] text-[var(--bg-base)]' : 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-main)]')}
            >
              {vr.label}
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
          <svg key={`${scene}-${variant}-${time}`} viewBox="0 0 900 420" className="block w-full h-auto c-pop aspect-[900/600] sm:aspect-[900/420]" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            {SceneFn({ t: time, v: variant })}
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
