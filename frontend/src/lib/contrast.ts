/**
 * Skrip kalkulasi rasio kontras WCAG 2.1 untuk token warna Karang Taruna (Hitam & Emas).
 */

export function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim()
  const r = parseInt(clean.substring(0, 2), 16)
  const g = parseInt(clean.substring(2, 4), 16)
  const b = parseInt(clean.substring(4, 6), 16)
  return [r, g, b]
}

export function relativeLuminance(r: number, g: number, b: number): number {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs
}

export function getContrastRatio(hex1: string, hex2: string): number {
  const [r1, g1, b1] = parseHex(hex1)
  const [r2, g2, b2] = parseHex(hex2)
  const l1 = relativeLuminance(r1, g1, b1)
  const l2 = relativeLuminance(r2, g2, b2)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export const THEME_CONTRAST_TOKENS = {
  bgBase: '#0B0B0D',
  bgSurface: '#141417',
  bgElevated: '#1C1C21',
  textMain: '#F5F5F0',
  textMuted: '#A8A398',
  textFaint: '#858177',
  primaryGold: '#EDB717',
  primaryText: '#0B0B0D',
  yellowHighlight: '#F7EE17',
  brandRed: '#E13438',
  success: '#34D399',
  successText: '#6EE7B7',
  successSurface: '#0D261D',
  warningText: '#F5D061',
  warningSurface: '#241C08',
  dangerCoral: '#F87171',
  dangerHover: '#EF4444',
  dangerText: '#FCA5A5',
  dangerSurface: '#2B1215',
  infoText: '#F5E6C4',
  infoSurface: '#221B0A',
  focusRing: '#EDB717',
}
