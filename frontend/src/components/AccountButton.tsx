import { Link, useLocation } from 'react-router'
import { useAuth } from './auth'

export default function AccountButton() {
  const { session, open } = useAuth()
  const { pathname } = useLocation()
  if (session === 'checking') return null
  const className = 'decision-secondary rounded px-4 py-2'
  return <div>{session === 'member'
    ? <Link to="/profile" aria-current={pathname === '/profile' ? 'page' : undefined} className={`inline-block ${className}`}>프로필</Link>
    : <button type="button" className={className} onClick={() => open(pathname)}>로그인</button>}</div>
}
