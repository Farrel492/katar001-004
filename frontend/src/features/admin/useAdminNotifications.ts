import { useCallback, useEffect, useRef, useState } from 'react'
import { getAdminNotifications, type AdminNotifications } from '@/lib/api'

const EMPTY: AdminNotifications = {
  aspirations_new: 0,
  events_draft: 0,
  albums_draft: 0,
  finance_draft: 0,
  activity_unread: 0,
  total: 0,
}

const POLL_MS = 60_000

/**
 * Mengambil jumlah notifikasi sidebar. Polling tiap 60 detik hanya saat tab terlihat;
 * permintaan ini sekaligus menjadi detak "online" akun di server.
 */
export function useAdminNotifications(enabled: boolean, routeKey: string) {
  const [data, setData] = useState<AdminNotifications>(EMPTY)
  const alive = useRef(true)

  const refresh = useCallback(async () => {
    try {
      const res = await getAdminNotifications()
      if (alive.current) setData({ ...EMPTY, ...res })
    } catch {
      /* diam: badge hanya kemudahan, bukan fitur kritis */
    }
  }, [])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (!enabled) {
      setData(EMPTY)
      return
    }
    void refresh()
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh()
    }, POLL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, refresh, routeKey])

  return { notifications: data, refresh }
}
