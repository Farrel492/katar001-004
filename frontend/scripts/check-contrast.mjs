// Skrip kalkulasi rasio kontras WCAG 2.1 untuk token warna Karang Taruna (Hitam & Emas)

function parseHex(hex) {
  const clean = hex.replace('#', '').trim();
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return [r, g, b];
}

function relativeLuminance(r, g, b) {
  const [rs, gs, bs] = [r, g, b].map(c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function getContrastRatio(hex1, hex2) {
  const [r1, g1, b1] = parseHex(hex1);
  const [r2, g2, b2] = parseHex(hex2);
  const l1 = relativeLuminance(r1, g1, b1);
  const l2 = relativeLuminance(r2, g2, b2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const tokens = {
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
};

const checks = [
  { name: 'Teks Utama (#F5F5F0) di atas Latar Dasar (#0B0B0D)', fg: tokens.textMain, bg: tokens.bgBase, target: 4.5 },
  { name: 'Teks Utama (#F5F5F0) di atas Permukaan (#141417)', fg: tokens.textMain, bg: tokens.bgSurface, target: 4.5 },
  { name: 'Teks Utama (#F5F5F0) di atas Permukaan Elevated (#1C1C21)', fg: tokens.textMain, bg: tokens.bgElevated, target: 4.5 },
  { name: 'Teks Sekunder (#A8A398) di atas Latar Dasar (#0B0B0D)', fg: tokens.textMuted, bg: tokens.bgBase, target: 4.5 },
  { name: 'Teks Sekunder (#A8A398) di atas Permukaan (#141417)', fg: tokens.textMuted, bg: tokens.bgSurface, target: 4.5 },
  { name: 'Teks Faint (#858177) di atas Latar Dasar (#0B0B0D)', fg: tokens.textFaint, bg: tokens.bgBase, target: 4.5 },
  { name: 'Teks Hitam (#0B0B0D) di atas Tombol Emas (#EDB717)', fg: tokens.primaryText, bg: tokens.primaryGold, target: 4.5 },
  { name: 'Tautan Emas (#EDB717) di atas Latar Dasar (#0B0B0D)', fg: tokens.primaryGold, bg: tokens.bgBase, target: 4.5 },
  { name: 'Tautan Emas (#EDB717) di atas Permukaan (#141417)', fg: tokens.primaryGold, bg: tokens.bgSurface, target: 4.5 },
  { name: 'Merah Logo (#E13438) di atas Latar Dasar (#0B0B0D)', fg: tokens.brandRed, bg: tokens.bgBase, target: 3.0 },
  { name: 'Success (#34D399) di atas Latar Dasar (#0B0B0D)', fg: tokens.success, bg: tokens.bgBase, target: 4.5 },
  { name: 'Success Text (#6EE7B7) di atas Success Surface (#0D261D)', fg: tokens.successText, bg: tokens.successSurface, target: 4.5 },
  { name: 'Warning Text (#F5D061) di atas Warning Surface (#241C08)', fg: tokens.warningText, bg: tokens.warningSurface, target: 4.5 },
  { name: 'Danger Coral (#F87171) di atas Latar Dasar (#0B0B0D)', fg: tokens.dangerCoral, bg: tokens.bgBase, target: 4.5 },
  { name: 'Danger Coral (#F87171) di atas Permukaan (#141417)', fg: tokens.dangerCoral, bg: tokens.bgSurface, target: 4.5 },
  { name: 'Danger Text (#FCA5A5) di atas Danger Surface (#2B1215)', fg: tokens.dangerText, bg: tokens.dangerSurface, target: 4.5 },
  { name: 'Teks Hitam (#0B0B0D) di atas Tombol Danger (#F87171)', fg: tokens.primaryText, bg: tokens.dangerCoral, target: 4.5 },
  { name: 'Info Text (#F5E6C4) di atas Info Surface (#221B0A)', fg: tokens.infoText, bg: tokens.infoSurface, target: 4.5 },
  { name: 'Focus Ring Emas (#EDB717) terhadap Latar Dasar (#0B0B0D)', fg: tokens.focusRing, bg: tokens.bgBase, target: 3.0 },
  { name: 'Focus Ring Emas (#EDB717) terhadap Permukaan (#141417)', fg: tokens.focusRing, bg: tokens.bgSurface, target: 3.0 },
];

console.log('| Kombinasi Warna | Rasio | Target | Status | Level WCAG |');
console.log('|---|---|---|---|---|');
let passedCount = 0;
for (const check of checks) {
  const ratio = getContrastRatio(check.fg, check.bg);
  const ratioStr = ratio.toFixed(2) + ':1';
  const passed = ratio >= check.target;
  if (passed) passedCount++;
  let level = 'Gagal';
  if (ratio >= 7.0) level = 'AAA';
  else if (ratio >= 4.5) level = 'AA';
  else if (ratio >= 3.0) level = 'AA Large / UI';

  console.log(`| ${check.name} | ${ratioStr} | >= ${check.target}:1 | ${passed ? '✓ Lolos' : '✗ Gagal'} | ${level} |`);
}
console.log(`\nRingkasan: ${passedCount}/${checks.length} lolos`);
if (passedCount !== checks.length) process.exit(1);
