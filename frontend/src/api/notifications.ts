import { request } from './client'

export interface Notification {
  notificationId: number
  type: 'decision:completed' | 'vote:completed'
  decisionId: number
  title: string
  message: string
  createdAt: string
  readAt: string | null
}

export async function readNotifications() {
  const [page, count] = await Promise.all([
    request<{ items: Notification[] }>('notifications?limit=20'),
    request<{ unreadCount: number }>('notifications/unread-count'),
  ])
  return { items: page.items, unread: count.unreadCount }
}

export const markRead = (id: number) => request<null>(`notifications/${id}/read`, { method: 'PATCH' })
export const markAllRead = () => request<null>('notifications/read-all', { method: 'PATCH' })

/** Opens the live channel. It only carries notifications created from now on. */
export function openNotificationSocket() {
  const url = new URL('/api/socket', window.location.href)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return new WebSocket(url)
}
