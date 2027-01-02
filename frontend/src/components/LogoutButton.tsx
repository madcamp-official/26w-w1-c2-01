import { useState } from 'react'
import { useAuth } from './auth'
import Button from './ui/Button'

export default function LogoutButton() {
  const { signedOut } = useAuth()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function logout() {
    setBusy(true)
    setFailed(false)
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
      if (response.status !== 204) throw new Error('Logout failed')
      signedOut()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return <div className="text-right">
    <Button variant="secondary" disabled={busy} onClick={logout}>{busy ? '로그아웃 중…' : '로그아웃'}</Button>
    {failed && <p role="alert" className="mt-2 text-sm">로그아웃에 실패했습니다. 다시 시도해 주세요.</p>}
  </div>
}
