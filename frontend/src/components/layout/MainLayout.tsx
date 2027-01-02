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

    </div>
  )
}
