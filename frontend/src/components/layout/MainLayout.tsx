import { Outlet, useLocation } from 'react-router'
import Header from './Header'

export default function MainLayout() {
  const path = useLocation().pathname
  const isCover = path === '/'
  if (isCover) return <main><Outlet /></main>
  return (
    <div className={`flex min-h-screen flex-col ${(['/archive', '/create', '/match', '/activity'].includes(path) || path.startsWith('/vote/') || path.startsWith('/result/')) ? 'court-interior' : ''}`}>
      <Header />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">
        <Outlet />
      </main>

      <footer
        className="
          border-t border-gray-200 py-5
          text-center text-sm text-gray-500
        "
      >
        © 2027 결정청
      </footer>
    </div>
  )
}