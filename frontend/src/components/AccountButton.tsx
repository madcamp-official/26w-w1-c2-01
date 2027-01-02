import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from './auth'
import NotificationMenu from './NotificationMenu'

// A head and shoulders cut out of a disc, one row of pixels at a time.
const person = 'M7 0h6v1h-6zM5 1h10v1h-10zM3 2h14v1h-14zM2 3h16v1h-16zM2 4h6v1h-6zM12 4h6v1h-6zM1 5h6v1h-6zM13 5h6v1h-6zM1 6h5v1h-5zM14 6h5v1h-5zM0 7h6v1h-6zM14 7h6v1h-6zM0 8h7v1h-7zM13 8h7v1h-7zM0 9h7v1h-7zM13 9h7v1h-7zM0 10h9v1h-9zM11 10h9v1h-9zM0 11h20v1h-20zM0 12h7v1h-7zM13 12h7v1h-7zM1 13h4v1h-4zM15 13h4v1h-4zM1 14h3v1h-3zM16 14h3v1h-3zM2 15h2v1h-2zM16 15h2v1h-2zM2 16h3v1h-3zM15 16h3v1h-3zM3 17h4v1h-4zM13 17h4v1h-4zM5 18h10v1h-10zM7 19h6v1h-6z'

export default function AccountButton() {
  const { session, pictureUrl, open } = useAuth()
  const [failedUrl, setFailedUrl] = useState<string>()
  const { pathname } = useLocation()
  if (session === 'checking') return null
  return <div>{session === 'member'
    ? <div className="flex items-center gap-2"><NotificationMenu /><Link to="/profile" aria-label="프로필" title="프로필" aria-current={pathname === '/profile' ? 'page' : undefined} className="block text-ivory hover:text-gold aria-[current=page]:text-gold">
      {pictureUrl && failedUrl !== pictureUrl
        // Google may refuse pictures requested with a referrer.
        ? <img src={pictureUrl} alt="" width="40" height="40" referrerPolicy="no-referrer" className="size-10 rounded-full object-cover" onError={() => setFailedUrl(pictureUrl)} />
        : <svg aria-hidden="true" viewBox="0 0 20 20" width="40" height="40" shapeRendering="crispEdges" fill="currentColor"><path d={person} /></svg>}
    </Link></div>
    : <button type="button" className="decision-secondary rounded px-4 py-2" onClick={() => open(pathname)}>로그인</button>}</div>
}
