import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'

const TIPS = [
  { text: 'Halo, aku Si Katar! Mau lihat kegiatan terdekat?', to: '/agenda', label: 'Lihat agenda' },
  { text: 'Punya usulan untuk lingkungan? Sampaikan lewat aspirasi, tanpa perlu masuk akun.', to: '/aspirasi', label: 'Kirim aspirasi' },
  { text: 'Kas kami terbuka untuk warga. Cek pemasukan dan pengeluarannya.', to: '/keuangan', label: 'Lihat keuangan' },
  { text: 'Mau lihat foto-foto kegiatan terbaru?', to: '/dokumentasi', label: 'Buka dokumentasi' },
]

const SEEN_KEY = 'katar_mascot_seen'

/** Maskot kartun melayang; gelembung sapaan tampil sekali per sesi lalu hanya saat diklik. */
export function Mascot() {
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)

  useEffect(() => {
    let seen = false
    try { seen = sessionStorage.getItem(SEEN_KEY) === '1' } catch { /* abaikan */ }
    if (seen) return
    const t1 = window.setTimeout(() => {
      setOpen(true)
      try { sessionStorage.setItem(SEEN_KEY, '1') } catch { /* abaikan */ }
    }, 2500)
    const t2 = window.setTimeout(() => setOpen(false), 12000)
    return () => { window.clearTimeout(t1); window.clearTimeout(t2) }
  }, [])

  const tip = TIPS[i]
  const poke = () => {
    if (open) setI((n) => (n + 1) % TIPS.length)
    setOpen(true)
  }

  return (
    <div className="fixed bottom-5 left-4 z-30 flex flex-col items-start gap-2 max-w-[calc(100vw-96px)]">
      {open && (
        <div role="status" className="c-pop relative max-w-[250px] rounded-2xl rounded-bl-sm border-[2.5px] border-[#2B1D0E] bg-white px-4 py-3 text-xs font-bold text-[#2B1D0E] shadow-xl">
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Tutup pesan maskot"
            className="absolute -top-3 -right-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#2B1D0E] text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <p className="leading-relaxed">{tip.text}</p>
          <Link to={tip.to} onClick={() => setOpen(false)} className="mt-2 inline-flex min-h-[36px] items-center rounded-full bg-[#EDB717] px-3 text-[11px] font-extrabold text-[#2B1D0E]">
            {tip.label}
          </Link>
        </div>
      )}
      <button
        type="button"
        onClick={poke}
        aria-label="Si Katar, maskot Karang Taruna. Klik untuk saran halaman"
        className="group flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[#2B1D0E] bg-[#FFF3D1] shadow-xl transition-transform duration-200 hover:scale-110 active:scale-95 cursor-pointer"
      >
        <svg viewBox="0 0 80 80" className="h-14 w-14 cg c-bounce" aria-hidden="true">
          <circle cx="40" cy="44" r="22" fill="#F6C9A0" stroke="#2B1D0E" strokeWidth="3" />
          <path d="M16 38 Q40 4 64 38 Q40 26 16 38Z" fill="#EDB717" stroke="#2B1D0E" strokeWidth="3" strokeLinejoin="round" />
          <rect x="16" y="36" width="48" height="6" rx="3" fill="#E13438" stroke="#2B1D0E" strokeWidth="2.4" />
          <g className="cg c-blink"><circle cx="32" cy="50" r="3" fill="#2B1D0E" /><circle cx="48" cy="50" r="3" fill="#2B1D0E" /></g>
          <path d="M33 58 Q40 65 47 58" stroke="#2B1D0E" strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="25" cy="56" r="3.5" fill="#FB7185" opacity=".6" />
          <circle cx="55" cy="56" r="3.5" fill="#FB7185" opacity=".6" />
          <g className="cg c-mascot-wave"><path d="M64 66 Q74 56 72 46" stroke="#2B1D0E" strokeWidth="5" strokeLinecap="round" fill="none" /><circle cx="72" cy="44" r="5" fill="#F6C9A0" stroke="#2B1D0E" strokeWidth="2.4" /></g>
        </svg>
      </button>
    </div>
  )
}
