import { Link, NavLink } from 'react-router'

export default function Header() {
  const menus = [
    { name: '홈', path: '/' },
    { name: '지난 고민', path: '/archive' },
    { name: '내 활동', path: '/activity' },
  ]

  return (
    <header className="border-b border-gray-200 bg-white">
      <div
        className="
          mx-auto flex max-w-5xl flex-wrap
          items-center justify-between gap-4 px-5 py-4
        "
      >
        <Link to="/" className="text-xl font-bold">
          서비스명
        </Link>

        <nav
          aria-label="주 메뉴"
          className="flex flex-wrap items-center gap-5"
        >
          {menus.map((menu) => (
            <NavLink
              key={menu.path}
              to={menu.path}
              end={menu.path === '/'}
              className={({ isActive }) =>
                isActive
                  ? 'text-sm font-bold text-gray-900'
                  : 'text-sm text-gray-500 hover:text-gray-900'
              }
            >
              {menu.name}
            </NavLink>
          ))}

          <Link
            to="/login"
            className="
              rounded-lg bg-gray-900 px-4 py-2
              text-sm font-medium text-white
              hover:bg-gray-700
            "
          >
            로그인
          </Link>
        </nav>
      </div>
    </header>
  )
}