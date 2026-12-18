import { Navigate, Outlet } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAdminAuth } from './context/AdminAuthContext'

/** Menahan halaman admin bagi akun yang tidak punya izin; backend tetap menjadi penjaga utama. */
export default function RequirePermission({ permission }: { permission: string }) {
  const { currentUser, isLoading, can } = useAdminAuth()
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12 min-h-[200px]">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)]" />
      </div>
    )
  }
  if (!currentUser || !can(permission)) return <Navigate to="/admin" replace />
  return <Outlet />
}
