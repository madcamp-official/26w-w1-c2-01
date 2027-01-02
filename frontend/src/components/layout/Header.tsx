import { Link, NavLink } from 'react-router'

import { useAuth } from '../auth'
import { useLocation } from 'react-router'

export default function Header() {
  const { session, open } = useAuth()
  const location = useLocation()
  const menus = [
    { name: '홈', path: '/' },
    { name: '사건 기록실', path: '/archive' },
    { name: '내 활동', path: '/activity' },
  ]

  return (
    <header className="border-b border-gold bg-navy text-ivory">
      <div
        className="
          mx-auto flex max-w-5xl flex-wrap
          items-center justify-between gap-4 px-5 py-4
        "
      >
        <Link to="/" className="font-display text-2xl font-bold">
          결정청
        </Link>

        <nav
          aria-label="주 메뉴"
          className="flex flex-wrap items-center gap-5"
        >
          {menus.map((menu) => (
            <NavLink
              key={menu.path}
              to={menu.path}
              onClick={event => { if (menu.path === '/activity' && session !== 'member') { event.preventDefault(); open('/activity') } }}
              end={menu.path === '/'}
              className={({ isActive }) =>
                isActive
                  ? 'text-sm font-bold text-gold'
                  : 'text-sm text-ivory hover:text-gold'
              }
            >
              {menu.name}
            </NavLink>
          ))}

          {session !== 'member' && <button className="decision-secondary rounded px-4 py-2" onClick={() => open(location.pathname)}>로그인</button>}
        </nav>
      </div>
    </header>
  )
}