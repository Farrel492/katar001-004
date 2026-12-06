import { useEffect, useRef, useState } from 'react'

/**
 * Menandai elemen "terlihat" sekali saja saat masuk viewport.
 * Jika prefers-reduced-motion aktif atau IntersectionObserver tidak ada,
 * langsung terlihat tanpa animasi.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(threshold = 0.12) {
    const ref = useRef<T | null>(null)
    const [visible, setVisible] = useState(false)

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
                if (entries.some((e) => e.isIntersecting)) {
                    setVisible(true)
                    io.disconnect()
                }
            },
            { threshold, rootMargin: '0px 0px -8% 0px' },
        )
        io.observe(el)
        return () => io.disconnect()
    }, [threshold])

    return { ref, visible }
}