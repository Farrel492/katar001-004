import { useEffect, useRef, useState } from 'react'

/**
 * Menandai elemen terlihat saat masuk viewport dan menyembunyikannya lagi saat keluar,
 * sehingga animasi diputar ulang ketika pengguna menggulir naik maupun turun.
 * Arah keluar (atas/bawah) dikembalikan agar elemen masuk dari sisi yang benar.
 * Jika prefers-reduced-motion aktif atau IntersectionObserver tidak ada, langsung terlihat.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(threshold = 0.12) {
    const ref = useRef<T | null>(null)
    const [visible, setVisible] = useState(false)
    const [dir, setDir] = useState<'down' | 'up'>('down')

    useEffect(() => {
        const el = ref.current
        if (!el) return
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        if (reduce || typeof IntersectionObserver === 'undefined') {
            setVisible(true)
            return
        }
        const io = new IntersectionObserver(
            (entries) => {
                for (const e of entries) {
                    if (e.isIntersecting) {
                        setVisible(true)
                    } else {
                        // elemen di atas viewport -> nanti masuk dari atas saat digulir naik
                        setDir(e.boundingClientRect.top < 0 ? 'up' : 'down')
                        setVisible(false)
                    }
                }
            },
            { threshold, rootMargin: '0px 0px -6% 0px' },
        )
        io.observe(el)
        return () => io.disconnect()
    }, [threshold])

    return { ref, visible, dir }
}
