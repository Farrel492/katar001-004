# Design System — Website Karang Taruna RT 001 RW 004

**Versi:** 2.0 | **Tanggal:** 1 Desember 2026  
**Arah Visual:** Elegant Futuristic (dewasa, tenang, tepercaya). Satu bahasa desain untuk area publik dan admin, mengikuti palet logo Karang Taruna (hitam hangat & emas).  
- **Admin:** Padat, produktif, fokus pada keterbacaan data.  
- **Publik:** Lega, ukuran huruf lebih besar (ramah lansia), navigasi intuitif.  
- **Prinsip:** Keterbacaan nomor satu, garis tipis (*hairline*), angka `tabular-nums`, tanpa gradasi mencolok, kilau, atau neon glow.

---

## 1. Palet Warna & Desain Token (Dark Theme — Hitam & Emas)

Semua token warna didefinisikan sebagai CSS variables di `frontend/src/styles/tokens.css` dan dipetakan ke Tailwind CSS v4 via `@theme` di `frontend/src/index.css`.

| Token CSS | Nilai Hex / RGBA | Peran & Penggunaan |
| :--- | :--- | :--- |
| `--bg-base` | `#0B0B0D` | Latar belakang utama halaman (hitam hangat) |
| `--bg-surface` | `#141417` | Latar belakang kartu (*Card*), dropdown, dan kontainer |
| `--bg-elevated` | `#1C1C21` | Latar komponen melayang (*elevated*), header tabel, input |
| `--border-hairline` | `rgba(240, 230, 210, 0.08)` | Garis batas tipis (*hairline*) pembatas konten dan kartu |
| `--border-subtle` | `var(--border-hairline)` | Alias garis batas halus |
| `--border-strong` | `rgba(240, 230, 210, 0.18)` | Garis batas penekanan (*active*, *hover*, divider) |
| `--text-main` | `#F5F5F0` | Teks utama, heading, dan informasi penting (putih gading) |
| `--text-muted` | `#A8A398` | Teks sekunder, deskripsi, label, dan metadata (abu hangat) |
| `--text-faint` | `#78746B` | Teks pendukung/pelengkap berprioritas rendah |
| `--text-link` | `#EDB717` | Tautan teks (emas) |
| `--primary` | `#EDB717` | Warna aksen utama (emas) untuk tombol primer dan penanda aktif |
| `--primary-hover`| `#D9A612` | Efek hover tombol primer |
| `--primary-text` | `#0B0B0D` | Teks hitam hangat di atas tombol emas |
| `--accent` | `#EDB717` | Aksen utama untuk tautan aktif, penanda tab, dan focus ring |
| `--accent-hover` | `#F5C738` | Variasi terang aksen emas saat interaksi/garis tepi grafik |
| `--highlight-yellow` | `#F7EE17` | Sorotan sangat kecil (penanda "baru"/angka penting) |
| `--brand-red` | `#E13438` | Aksen merah logo; **hanya** untuk elemen merek kecil (dilarang untuk teks kecil/error) |
| `--success` | `#34D399` | Status *Published*, pemasukan, dan kondisi normal |
| `--warning` | `#EDB717` | Status peringatan dan perhatian |
| `--danger` | `#EF4444` | Latar tombol aksi destruktif dan pola pengeluaran grafik |
| `--danger-text` | `#F87171` | Teks error dan pesan bahaya (koral terang, berbeda dari merah logo) |
| `--info` | `#38BDF8` | Penanda info netral bila diperlukan |

---

## 2. Tabel Verifikasi Rasio Kontras Aksesibilitas (WCAG 2.1 AA)

Dihitung langsung melalui skrip `frontend/scripts/check-contrast.mjs` (`frontend/src/lib/contrast.ts`). Standar WCAG 2.1 AA mensyaratkan rasio kontras minimal **4.5:1** untuk teks normal dan **3.0:1** untuk teks besar (>= 18px / 14pt bold) atau komponen grafis/UI (`focus ring`).

| Pasangan Warna (Foreground / Background) | Nilai Warna | Rasio Kontras | Target | Status WCAG | Keterangan |
| :--- | :--- | :---: | :---: | :---: | :--- |
| Teks Utama di atas Base | `#F5F5F0` / `#0B0B0D` | **17.98:1** | >= 4.5:1 | **✓ Lolos (AAA)** | Sangat kontras dan tajam |
| Teks Utama di atas Surface | `#F5F5F0` / `#141417` | **16.81:1** | >= 4.5:1 | **✓ Lolos (AAA)** | Keterbacaan optimal di dalam kartu |
| Teks Utama di atas Elevated | `#F5F5F0` / `#1C1C21` | **15.52:1** | >= 4.5:1 | **✓ Lolos (AAA)** | Jelas pada header tabel & modal |
| Teks Sekunder di atas Base | `#A8A398` / `#0B0B0D` | **7.83:1** | >= 4.5:1 | **✓ Lolos (AAA)** | Melebihi standar minimum |
| Teks Sekunder di atas Surface | `#A8A398` / `#141417` | **7.32:1** | >= 4.5:1 | **✓ Lolos (AAA)** | Jelas untuk label dan deskripsi |
| Teks Hitam di atas Tombol Emas | `#0B0B0D` / `#EDB717` | **10.66:1** | >= 4.5:1 | **✓ Lolos (AAA)** | Teks tombol primer sangat tegas |
| Tautan Emas di atas Base | `#EDB717` / `#0B0B0D` | **10.66:1** | >= 4.5:1 | **✓ Lolos (AAA)** | Tautan navigasi dan penanda aktif |
| Tautan Emas di atas Surface | `#EDB717` / `#141417` | **9.97:1** | >= 4.5:1 | **✓ Lolos (AAA)** | Tautan di dalam kartu |
| Merah Logo di atas Base | `#E13438` / `#0B0B0D` | **4.45:1** | >= 3.0:1 | **✓ Lolos (AA Large / UI)** | **Dibatasi** hanya untuk elemen merek kecil/UI; dilarang untuk teks kecil/error |
| Danger Coral di atas Base | `#F87171` / `#0B0B0D` | **7.11:1** | >= 4.5:1 | **✓ Lolos (AAA)** | Pesan error & teks destruktif |
| Danger Coral di atas Surface | `#F87171` / `#141417` | **6.65:1** | >= 4.5:1 | **✓ Lolos (AA)** | Pesan error di dalam kartu & form |
| Focus Ring Emas terhadap Base | `#EDB717` / `#0B0B0D` | **10.66:1** | >= 3.0:1 | **✓ Lolos (AAA)** | Indikator fokus keyboard jelas terlihat |
| Focus Ring Emas terhadap Surface | `#EDB717` / `#141417` | **9.97:1** | >= 3.0:1 | **✓ Lolos (AAA)** | Indikator fokus keyboard di dalam kartu |

---

## 3. Tipografi & Skala Teks

* **Font Utama:** `Plus Jakarta Sans` di-*self-host* via `@fontsource-variable/plus-jakarta-sans` (tanpa ketergantungan CDN eksternal).
* **Ukuran Teks Publik:** Teks dasar `17px - 18px` dengan line-height `1.6` agar nyaman bagi warga segala usia.
* **Ukuran Teks Admin:** Teks dasar `15px - 16px` untuk kenyamanan kepadatan data.
* **Angka Monospace/Tabular:** Data nominal uang, tanggal, dan tabel angka wajib menggunakan class `.tabular-nums` (`font-variant-numeric: tabular-nums`).

---

## 4. Bentuk, Motion, dan Aksesibilitas

* **Radius Sudut:**
  * Kartu (`Card`, `StatCard`): `16px` (`--radius-lg`, `var(--radius-card)`).
  * Kontrol Input & Tombol: `10px` (`--radius-sm`, `var(--radius-control)`).
  * Badge Status: `10px` (`--radius-sm`) atau pil (`rounded-full`) untuk chip kategori.
* **Target Sentuh Ponsel:** Minimal `44px x 44px` pada seluruh tombol, tautan navigasi, dan kontrol interaktif.
* **Aturan Motion:** Durasi transisi antarmuka `150ms - 250ms`. Wajib menghormati preferensi pengguna `prefers-reduced-motion` untuk mematikan animasi dekoratif.
* **Fokus Keyboard:** State `:focus-visible` menampilkan outline ring tegas warna Emas (`#EDB717`, `var(--accent)`) dengan offset `2px`.
* **Elevasi & Permukaan:** Elevasi dicapai lewat pembedaan latar (`--bg-base`, `--bg-surface`, `--bg-elevated`) dan border tipis (`--border-hairline`), dengan bayangan minimal (`--shadow-minimal`).
