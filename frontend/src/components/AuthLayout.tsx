import { useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import Button from './ui/Button'

import { Auth, intentKey, useAuth, type Session } from './auth'

function localPath(path: string | null) {
  return path && /^\/(?:create|match|activity|archive(?:\/[\w-]+)?|(?:vote|result)\/[\w-]+)?$/.test(path) ? path : '/'
}

export function ProtectedRoute() {
  const { session } = useAuth()
  const location = useLocation()
  if (session === 'checking') return <p role="status">로그인 상태 확인 중…</p>
  return session === 'member' ? <Outlet /> : <Navigate replace to="/archive" state={{ loginFor: location.pathname }} />
}

export function AuthLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const [session, setSession] = useState<Session>('checking')
  const [attempt, setAttempt] = useState(0)
  const [requested, setTarget] = useState<string | null>(null)
  const routeTarget = location.state?.loginFor
  const target = requested ?? (routeTarget ? localPath(routeTarget) : null)
  function dismiss() {
    setTarget(null)
    if (routeTarget) navigate(location.pathname, { replace: true, state: null })
  }
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    async function check() {
      try {
        const res = await fetch('/api/users/me', { credentials: 'same-origin', cache: 'no-store', signal: controller.signal })
        const user = res.ok ? await res.json() : null
        if (!controller.signal.aborted) setSession(res.status === 401 ? 'guest' : Number.isInteger(user?.id) ? 'member' : 'unavailable')
      } catch { if (!controller.signal.aborted) setSession('unavailable') }
    }
    void check()
    return () => controller.abort()
  }, [attempt])
  useEffect(() => {
    if (location.pathname === '/login' && location.search) sessionStorage.removeItem(intentKey)
    if (session !== 'member') return
    const pending = sessionStorage.getItem(intentKey)
    if (pending && location.pathname === '/') {
      sessionStorage.removeItem(intentKey)
      navigate(localPath(pending), { replace: true })
    } else if (target && (location.pathname !== target || routeTarget)) {
      navigate(target, { replace: true, state: null })
    }
  }, [session, location, target, routeTarget, navigate])
  useEffect(() => {
    if (target && session !== 'member' && !dialog.current?.open) dialog.current?.showModal()
    if ((!target || session === 'member') && dialog.current?.open) dialog.current.close()
  }, [target, session])
  function open(path: string) {
    if (session === 'member') navigate(localPath(path))
    else setTarget(localPath(path))
  }
  return <Auth.Provider value={{ session, open }}>
    <Outlet />
    <dialog ref={dialog} aria-labelledby="welcome" className="login-document" onCancel={dismiss} onClose={dismiss}>
      <h2 id="welcome" className="text-2xl font-bold">결정청에 오신 것을 환영합니다.</h2>
      <p className="my-5">Google 계정으로 로그인하면 익명으로 참여할 수 있어요. 다른 배심원에게 실명과 이메일은 공개되지 않습니다.</p>
      {session === 'unavailable' && <p role="status" className="mb-4">인증 서버 연결을 확인해 주세요. <button className="underline" onClick={() => {setSession('checking'); setAttempt(n => n+1)}}>다시 확인</button></p>}
      <Button disabled={session !== 'guest'} onClick={() => {
        sessionStorage.setItem(intentKey, target || '/')
        window.location.assign('/api/auth/google')
      }}>Google 계정으로 계속하기</Button>
      <Button className="ml-2" variant="secondary" onClick={dismiss}>닫기</Button>
    </dialog>
  </Auth.Provider>
}
