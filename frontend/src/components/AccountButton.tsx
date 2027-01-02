import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from './auth'

export default function AccountButton() {
  const { session, pictureUrl, open } = useAuth()
  const [failedUrl, setFailedUrl] = useState<string>()
  const { pathname } = useLocation()
  if (session === 'checking') return null
  return <div>{session === 'member'
    ? <Link to="/profile" aria-label="프로필" title="프로필" aria-current={pathname === '/profile' ? 'page' : undefined} className="decision-secondary inline-block px-2 py-1.5">
      {pictureUrl && failedUrl !== pictureUrl
        // Google may refuse pictures requested with a referrer.
        ? <img src={pictureUrl} alt="" width="30" height="30" referrerPolicy="no-referrer" className="size-[30px] object-cover" onError={() => setFailedUrl(pictureUrl)} />
        : <svg aria-hidden="true" viewBox="0 0 10 10" width="30" height="30" shapeRendering="crispEdges">
          <path className="fill-paper" d="M3 0h4v1h1v3h-1v1h-4v-1h-1v-3h1z" />
          <path className="fill-gold" d="M2 6h6v1h1v1h1v2h-10v-2h1v-1h1z" />
          <path fill="#d9731f" d="M0 9h10v1h-10z" />
        </svg>}
    </Link>
    : <button type="button" className="decision-secondary rounded px-4 py-2" onClick={() => open(pathname)}>로그인</button>}</div>
}
