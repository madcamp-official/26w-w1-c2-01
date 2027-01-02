export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

let refreshing: Promise<Response> | undefined

// Relative paths keep the login cookies on the Vite origin (localhost:3000).
export async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const response = await fetch('/api/' + path, { credentials: 'same-origin', cache: 'no-store', ...init })
  if (response.status === 401 && retry) {
    refreshing ??= fetch('/api/auth/refresh', { method: 'POST' }).finally(() => { refreshing = undefined })
    if ((await refreshing).ok) return request<T>(path, init, false)
  }
  if (response.status === 204) return null as T
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    if (response.status === 401 && !init.signal?.aborted) window.dispatchEvent(new Event('session-expired'))
    throw new ApiError(response.status, data?.error?.message ?? '서버에 연결할 수 없습니다.')
  }
  return data
}

export function post<T>(path: string, data?: object) {
  return request<T>(path, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) })
}

export async function list<T>(path: string, filter = '', init?: RequestInit) {
  const items: T[] = []
  let cursor: string | null = null
  do {
    const page: {items:T[]; nextCursor:string|null} = await request(path + '?limit=100' + filter + (cursor ? '&cursor=' + cursor : ''), init)
    items.push(...page.items)
    cursor = page.nextCursor
  } while (cursor)
  return items
}
