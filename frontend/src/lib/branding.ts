/**
 * Konstanta branding dan logo default organisasi Karang Taruna
 */

export const DEFAULT_LOGO_PATH = '/logo-katar.jpg'
export const DEFAULT_LOGO_ALT = 'Logo Karang Taruna RT 001 RW 004 Jatibening Baru'

/**
 * Mengembalikan URL logo aktif: mengutamakan logo_url dari API profil,
 * dan menggunakan DEFAULT_LOGO_PATH bila belum ada atau gagal dimuat.
 */
export function getActiveLogoUrl(profileLogoUrl?: string | null): string {
  if (profileLogoUrl && profileLogoUrl.trim() !== '') {
    return profileLogoUrl
  }
  return DEFAULT_LOGO_PATH
}
