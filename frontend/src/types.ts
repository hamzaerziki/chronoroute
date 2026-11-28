export type Role = 'admin' | 'user'

export interface Leave {
  balance_days: number
  remainder_minutes: number
  total_earned_days: number
  updated_at: string
}

export interface User {
  id: string
  username: string
  full_name: string
  role: Role
  active: boolean
  created_at: string
  leave: Leave
}

export interface WorkSession {
  id: string
  user_id: string
  user_name: string
  work_date: string
  start_time: string
  end_time: string
  minutes: number
  note: string | null
  created_at: string
}

export interface Dashboard {
  leave: Leave
  this_month_minutes: number
  total_minutes: number
  sessions_count: number
  recent_sessions: WorkSession[]
}

export interface LoginResponse {
  token: string
  user: User
}

export interface SessionPayload {
  user_id?: string
  work_date: string
  start_time: string
  end_time: string
  note?: string
}

export interface UserPayload {
  username: string
  password: string
  full_name: string
  role: Role
}
