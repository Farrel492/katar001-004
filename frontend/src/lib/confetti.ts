const COLORS = ['#EDB717', '#E13438', '#F7EE17', '#FFFFFF', '#8A5A00']

/** Hujan konfeti emas-merah singkat. Tidak melakukan apa pun bila pengguna memilih mengurangi gerakan. */
export function burstConfetti(count = 70) {
  if (typeof document === 'undefined') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span')
    p.className = 'confetti-piece'
    p.style.left = `${Math.random() * 100}vw`
    p.style.background = COLORS[i % COLORS.length]
    p.style.borderRadius = i % 3 === 0 ? '50%' : '2px'
    p.style.setProperty('--dx', `${(Math.random() - 0.5) * 260}px`)
    p.style.setProperty('--rot', `${360 + Math.random() * 720}deg`)
    p.style.setProperty('--dur', `${1.8 + Math.random() * 1.4}s`)
    p.style.animationDelay = `${Math.random() * 0.35}s`
    host.appendChild(p)
  }
  document.body.appendChild(host)
  window.setTimeout(() => host.remove(), 3800)
}
