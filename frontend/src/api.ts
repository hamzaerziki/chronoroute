import type {
  Dashboard,
  LoginResponse,
  SessionPayload,
  User,
  UserPayload,
  WorkSession,
} from './types'

const API_URL = import.meta.env.VITE_API_URL ?? '/api'
const TOKEN_KEY = 'hours_trucker_token'

let token: string | null = localStorage.getItem(TOKEN_KEY)

export function setStoredToken(value: string | null): void {
  token = value
  if (value) {
    localStorage.setItem(TOKEN_KEY, value)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

function withQuery(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value) search.set(key, value)
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${API_URL}${path}`, { ...options, headers })
  if (response.status === 401 && token) setStoredToken(null)

  const text = await response.text()
  const data = text ? JSON.parse(text) : null
  if (!response.ok) {
    throw new Error(data?.error ?? `Request failed (${response.status})`)
  }
  return data as T
}

export const api = {
  login(username: string, password: string): Promise<LoginResponse> {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    })
  },

  me(): Promise<User> {
    return request('/auth/me')
  },

  dashboard(userId?: string): Promise<Dashboard> {
    return request(`/dashboard${withQuery({ user_id: userId })}`)
  },

  users(): Promise<User[]> {
    return request('/users')
  },

  createUser(payload: UserPayload): Promise<User> {
    return request('/users', { method: 'POST', body: JSON.stringify(payload) })
  },

  updateUser(
    id: string,
    payload: Partial<Pick<User, 'full_name' | 'role' | 'active'>>,
  ): Promise<User> {
    return request(`/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  changePassword(id: string, currentPassword: string | null, newPassword: string): Promise<{ message: string }> {
    return request(`/users/${encodeURIComponent(id)}/password`, {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    })
  },

  adjustLeave(id: string, days: number, reason: string): Promise<User['leave']> {
    return request(`/users/${encodeURIComponent(id)}/leave-adjustment`, {
      method: 'POST',
      body: JSON.stringify({ days, reason }),
    })
  },

  sessions(params: { userId?: string; from?: string; to?: string }): Promise<WorkSession[]> {
    return request(`/work-sessions${withQuery({ user_id: params.userId, from: params.from, to: params.to })}`)
  },

  createSession(payload: SessionPayload): Promise<WorkSession> {
    return request('/work-sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  updateSession(id: string, payload: SessionPayload): Promise<WorkSession> {
    return request(`/work-sessions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },

  deleteSession(id: string): Promise<void> {
    return request(`/work-sessions/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
}
