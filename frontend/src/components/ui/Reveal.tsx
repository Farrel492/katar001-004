import type { CSSProperties, ElementType, ReactNode } from 'react'
import { useReveal } from '@/hooks/useReveal'
import { cn } from '@/lib/utils'

interface RevealProps {
    children: ReactNode
    /** Urutan dalam daftar; tiap indeks menambah jeda 70 ms (maks 8) */
    index?: number
    as?: ElementType
    className?: string
}

export function Reveal({ children, index = 0, as: Tag = 'div', className }: RevealProps) {
    const { ref, visible } = useReveal<HTMLElement>()
    const style = { '--reveal-delay': `${Math.min(index, 8) * 70}ms` } as CSSProperties
    return (
        <Tag ref={ref} style={style} data-visible={visible} className={cn('reveal', className)}>
            {children}
        </Tag>
    )
}