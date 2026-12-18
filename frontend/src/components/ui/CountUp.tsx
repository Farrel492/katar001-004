import { useEffect, useRef, useState } from 'react'

interface CountUpProps {
  value: number
  duration?: number
  format?: (n: number) => string
  className?: string
}

/** Angka naik dari 0 ke nilai akhir saat terlihat; mengulang tiap masuk viewport. */
export function CountUp({ value, duration = 1100, format, className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const [shown, setShown] = useState(0)

  useEffect(() => {
    const el = ref.current
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!el || reduce || typeof IntersectionObserver === 'undefined') {
      setShown(value)
      return
    }
    let raf = 0
    const run = () => {
      const start = performance.now()
      const tick = (t: number) => {
        const p = Math.min(1, (t - start) / duration)
        setShown(Math.round(value * (1 - Math.pow(1 - p, 3))))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) run()
        else {
          cancelAnimationFrame(raf)
          setShown(0)
        }
      }
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [value, duration])

  return (
    <span ref={ref} className={className}>
      {format ? format(shown) : shown}
    </span>
  )
}
