import { ApiError, request } from '../api/client'
import { startTransition, useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { PixelBook } from './PixelBook'
import Button from './ui/Button'

import { Auth, intentKey, useAuth, type Session } from './auth'

function localPath(path: string | null) {
  return path && /^\/(?:create|match|profile|records|archive(?:\/[\w-]+)?|(?:vote|result)\/[\w-]+)?$/.test(path) ? path : '/'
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
  const [pictureUrl, setPictureUrl] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const [requested, setTarget] = useState<string | null>(null)
  const routeTarget = location.state?.loginFor
  const target = requested ?? (routeTarget ? localPath(routeTarget) : null)
  const prompted = useRef(false)
  function dismiss() {
    setTarget(null)
    if (routeTarget) navigate(location.pathname, { replace: true, state: null })
  }
  useEffect(() => {
    const expire = () => {
      prompted.current = false
      setSession('guest')
    }
    window.addEventListener('session-expired', expire)
    return () => window.removeEventListener('session-expired', expire)
  }, [])
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    async function check() {
      try {
        const user = await request<{id:number; pictureUrl?:string|null}>('users/me', {signal:controller.signal})
        if (controller.signal.aborted) return
        // Absent until the backend asks Google for the profile picture.
        setPictureUrl(user.pictureUrl ?? undefined)
        setSession(Number.isInteger(user.id) ? 'member' : 'unavailable')
      } catch (e) {
        if (!controller.signal.aborted) setSession(e instanceof ApiError && e.status === 401 ? 'guest' : 'unavailable')
      }
    }
    void check()
    return () => controller.abort()
  }, [attempt])
  useEffect(() => {
    // Case records are public, so only other pages prompt for login on arrival.
    if (session !== 'guest' || prompted.current || /^\/(archive|records|result)(\/|$)/.test(location.pathname)) return
    prompted.current = true
    if (!target) setTarget(localPath(location.pathname))
  }, [session, target, location.pathname])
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
  function signedOut() {
    prompted.current = true
    sessionStorage.removeItem(intentKey)
    setTarget(null)
    navigate('/', { replace: true })
    startTransition(() => setSession('guest'))
  }
  return <Auth.Provider value={{ session, pictureUrl, open, signedOut }}>
    <Outlet />
    <dialog ref={dialog} aria-labelledby="welcome" className="pixel-book login-document" onCancel={dismiss} onClose={dismiss}><PixelBook />
      <h2 id="welcome" className="text-2xl font-bold">결정청에 오신 것을 환영합니다.</h2>
      <p className="my-5">Google 계정으로 로그인하면 익명으로 참여할 수 있어요. 다른 배심원에게 실명과 이메일은 공개되지 않습니다.</p>
      {session === 'unavailable' && <p role="status" className="mb-4">인증 서버 연결을 확인해 주세요. <button className="underline" onClick={() => {setSession('checking'); setAttempt(n => n+1)}}>다시 확인</button></p>}
      <div className="flex flex-wrap gap-3"><Button disabled={session !== 'guest'} onClick={() => {
        sessionStorage.setItem(intentKey, target || '/')
        window.location.assign('/api/auth/google')
      }}>Google 계정으로 계속하기</Button>
      <Button variant="secondary" onClick={dismiss}>닫기</Button></div>
    </dialog>
  </Auth.Provider>
}
