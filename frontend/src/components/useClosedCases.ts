import { useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { readClosedCases, type ClosedCase } from '../api/archive'
import { useAuth } from './auth'

export function useClosedCases() {
  const { session } = useAuth()
  const [cases, setCases] = useState<ClosedCase[]>()
  const [failed, setFailed] = useState<'login' | 'error'>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (session === 'checking') return
    let active = true
    readClosedCases().then(rows => { if (active) { setCases(rows); setFailed(undefined) } })
      .catch(e => { if (active) setFailed(e instanceof ApiError && e.status === 401 ? 'login' : 'error') })
    return () => { active = false }
  }, [session, attempt])
  return { cases, failed, retry: () => { setFailed(undefined); setAttempt(n => n + 1) } }
}
