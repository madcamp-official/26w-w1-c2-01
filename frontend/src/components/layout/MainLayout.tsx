import { Outlet } from 'react-router'
import Header from './Header'

export default function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col">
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
        © 2027 서비스명
      </footer>
    </div>
  )
}