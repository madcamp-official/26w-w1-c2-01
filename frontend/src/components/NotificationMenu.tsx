import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Notification } from '../api/notifications'
import { useNotifications } from './useNotifications'

const bell = 'M6 0h2v1h-2zM5 1h4v1h-4zM3 2h8v1h-8zM2 3h10v1h-10zM2 4h10v1h-10zM2 5h10v1h-10zM2 6h10v1h-10zM2 7h10v1h-10zM2 8h10v1h-10zM1 9h12v1h-12zM0 10h14v1h-14zM0 11h14v1h-14zM5 13h4v1h-4zM6 14h2v1h-2z'

export default function NotificationMenu() {
  const { items, unread, failed, toast, load, read, readAll, dismiss } = useNotifications()
  const [shown, setShown] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!shown) return
    const outside = (event: Event) => { if (!root.current?.contains(event.target as Node)) setShown(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setShown(false); button.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [shown])
  const link = (item: Notification) => <Link to={`/result/${item.decisionId}`} className="notice-link" onClick={() => { read(item); setShown(false) }}>
    <span className="block font-bold">{!item.readAt && <span className="notice-dot"><span className="sr-only">읽지 않음: </span></span>}{item.title}</span>
    <span className="mt-1 block text-sm">{item.message}</span>
  </Link>

  return <div ref={root} className="relative">
    <button ref={button} type="button" aria-expanded={shown} aria-label={unread ? `알림, 읽지 않음 ${unread}건` : '알림'} title="알림"
      className="relative grid size-10 cursor-pointer place-items-center text-ivory hover:text-gold aria-expanded:text-gold"
      onClick={() => { if (!shown) { dismiss(); void load() } setShown(!shown) }}>
      <svg aria-hidden="true" viewBox="0 0 14 15" width="28" height="30" shapeRendering="crispEdges" fill="currentColor"><path d={bell} /></svg>
      {unread > 0 && <span aria-hidden="true" className="notice-count">{unread > 9 ? '9+' : unread}</span>}
    </button>
    {shown && <section aria-label="알림 목록" className="notice-panel">
      <header className="flex items-center justify-between gap-3 border-b-3 border-dashed border-brown p-4">
        <h2 className="text-lg font-bold">알림</h2>
        {unread > 0 && <button type="button" className="cursor-pointer text-sm underline" onClick={readAll}>모두 읽음</button>}
      </header>
      {failed ? <p role="alert" className="p-4 text-sm">알림을 불러오지 못했어요. <button type="button" className="cursor-pointer underline" onClick={load}>다시 시도</button></p>
        : !items ? <p role="status" className="p-4 text-sm">알림을 불러오고 있어요.</p>
        : !items.length ? <p className="p-4 text-sm">아직 알림이 없어요.</p>
        : <ul className="case-body m-0! max-h-80 p-0!">{items.map(item => <li key={item.notificationId}>{link(item)}</li>)}</ul>}
    </section>}
    <div role="status" className="notice-toast">{toast && !shown && <div className="flex items-start">
      <div className="min-w-0 flex-1">{link(toast)}</div>
      <button type="button" aria-label="알림 닫기" className="cursor-pointer p-4 font-bold" onClick={dismiss}>×</button>
    </div>}</div>
  </div>
}
