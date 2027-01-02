import AccountButton from '../AccountButton'
import { Link, NavLink } from 'react-router'

import { useAuth } from '../auth'

export default function Header() {
  const { session, open } = useAuth()
  const menus = [
    { name: '사건 기록실', path: '/archive' },
    { name: '사건 목록', path: '/records' },
    { name: '배심원 참여', path: '/match', member: true },
    { name: '내 활동', path: '/activity', member: true },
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
          className="main-menu flex flex-wrap items-center gap-y-2"
        >
          {menus.map((menu) => (
            <NavLink
              key={menu.path}
              to={menu.path}
              onClick={event => { if (menu.member && session !== 'member') { event.preventDefault(); open(menu.path) } }}
              className={({ isActive }) =>
                isActive
                  ? 'text-sm font-bold text-gold'
                  : 'text-sm text-ivory hover:text-gold'
              }
            >
              {menu.name}
            </NavLink>
          ))}

          <AccountButton />
        </nav>
      </div>
    </header>
  )
}