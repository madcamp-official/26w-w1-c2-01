import { useCallback, useEffect, useRef, useState } from 'react'
import { markAllRead, markRead, openNotificationSocket, readNotifications, type Notification } from '../api/notifications'

// Without a live channel, each retry reloads the list, so this is also the polling interval.
const retryMs = 30_000
const toastMs = 10_000

export function useNotifications() {
  const [items, setItems] = useState<Notification[]>()
  const [unread, setUnread] = useState(0)
  const [failed, setFailed] = useState(false)
  const [toast, setToast] = useState<Notification>()
  // Newest notification already shown; undefined until the first load.
  const newest = useRef<number | undefined>(undefined)

  const load = useCallback(async () => {
    try {
      const data = await readNotifications()
      setItems(data.items)
      setUnread(data.unread)
      setFailed(false)
      const latest = data.items[0]
      if (newest.current !== undefined && latest?.notificationId > newest.current && !latest.readAt) setToast(latest)
      newest.current = Math.max(newest.current ?? 0, latest?.notificationId ?? 0)
    } catch {
      setFailed(true)
    }
  }, [])

  useEffect(() => {
    let active = true
    let timer = 0
    let socket: WebSocket | undefined
    async function connect() {
      // Loading first also renews an expired login, which the socket cannot do itself.
      await load()
      if (!active) return
      socket = openNotificationSocket()
      socket.onopen = () => { if (active) void load() }
      socket.onmessage = event => {
        const item: Notification = JSON.parse(event.data)
        if (!active || item.notificationId <= (newest.current ?? 0)) return
        newest.current = item.notificationId
        setItems(all => [item, ...(all ?? [])].slice(0, 20))
        setUnread(count => count + 1)
        setToast(item)
      }
      socket.onclose = () => { if (active) timer = window.setTimeout(connect, retryMs) }
    }
    void connect()
    return () => {
      active = false
      window.clearTimeout(timer)
      socket?.close()
    }
  }, [load])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(undefined), toastMs)
    return () => window.clearTimeout(timer)
  }, [toast])

  const now = () => new Date().toISOString()
  function read(item: Notification) {
    setToast(undefined)
    if (item.readAt) return
    setItems(all => all?.map(other => other.notificationId === item.notificationId ? { ...other, readAt: now() } : other))
    setUnread(count => Math.max(0, count - 1))
    markRead(item.notificationId).catch(load)
  }
  function readAll() {
    setItems(all => all?.map(item => ({ ...item, readAt: item.readAt ?? now() })))
    setUnread(0)
    markAllRead().catch(load)
  }
  return { items, unread, failed, toast, load, read, readAll, dismiss: () => setToast(undefined) }
}
