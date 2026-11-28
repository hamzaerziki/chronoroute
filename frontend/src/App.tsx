import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { api, setStoredToken } from './api'
import type { Dashboard, Role, SessionPayload, User, WorkSession } from './types'

type Page = 'dashboard' | 'hours' | 'analytics' | 'users' | 'settings'
type Tone = 'blue' | 'cyan' | 'violet' | 'amber' | 'green'
type Notify = (type: 'success' | 'error', text: string) => void

type IconName =
  | 'home'
  | 'clock'
  | 'users'
  | 'settings'
  | 'logout'
  | 'calendar'
  | 'plus'
  | 'edit'
  | 'trash'
  | 'key'
  | 'shield'
  | 'check'
  | 'alert'
  | 'chart'
  | 'filter'
  | 'wallet'
  | 'arrow'
  | 'bolt'
  | 'route'
  | 'spark'
  | 'eye'
  | 'eyeOff'
  | 'close'
  | 'refresh'
  | 'info'
  | 'timer'
  | 'user'

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    home: (
      <>
        <path d="m3 10.5 9-7.5 9 7.5" />
        <path d="M5.5 9.5V21h13V9.5" />
        <path d="M9.5 21v-6h5v6" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5.5l3.5 2" />
      </>
    ),
    users: (
      <>
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 20c.4-3.4 2.7-5.2 5.5-5.2s5.1 1.8 5.5 5.2" />
        <path d="M16 5.5a3 3 0 0 1 0 5.8M17.2 14.7c2.2.5 3.5 2.2 3.8 5.3" />
      </>
    ),
    settings: (
      <>
        <path d="M4 7h16M4 12h16M4 17h16" />
        <circle cx="9" cy="7" r="2" />
        <circle cx="15" cy="12" r="2" />
        <circle cx="8" cy="17" r="2" />
      </>
    ),
    logout: (
      <>
        <path d="m10 17 5-5-5-5" />
        <path d="M15 12H3" />
        <path d="M21 5v14" />
      </>
    ),
    calendar: (
      <>
        <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
        <path d="M8 3v4M16 3v4M3.5 10h17" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    edit: (
      <>
        <path d="M4 20h4L18 10l-4-4L4 16v4Z" />
        <path d="m14 6 4 4" />
      </>
    ),
    trash: (
      <>
        <path d="M4 7h16" />
        <path d="M9 7V4h6v3" />
        <path d="m6 7 1 13h10l1-13" />
      </>
    ),
    key: (
      <>
        <circle cx="8" cy="8" r="4" />
        <path d="m11 11 9 9M17 17l2-2" />
      </>
    ),
    shield: (
      <>
        <path d="M12 3 5 6v5c0 4.5 3 7.5 7 10 4-2.5 7-5.5 7-10V6l-7-3Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    alert: (
      <>
        <path d="M12 4 2.5 20h19L12 4Z" />
        <path d="M12 10v4M12 17h.01" />
      </>
    ),
    chart: (
      <>
        <path d="M3 20h18" />
        <path d="M6.5 20v-6M11.5 20V6M16.5 20v-9M21 20v-4" />
      </>
    ),
    filter: <path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z" />,
    wallet: (
      <>
        <rect x="3" y="6" width="18" height="14" rx="3" />
        <path d="M3 10h18M16 14h2" />
      </>
    ),
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
    bolt: <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />,
    route: (
      <>
        <circle cx="6" cy="18" r="2.5" />
        <circle cx="18" cy="6" r="2.5" />
        <path d="M8.5 18h4a5 5 0 0 0 0-10h-1a5 5 0 0 1 0-10" />
      </>
    ),
    spark: (
      <>
        <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
        <path d="m6 6 2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" />
      </>
    ),
    eye: (
      <>
        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    eyeOff: (
      <>
        <path d="m3 3 18 18" />
        <path d="M10.6 6.1A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-2.6 3.2M6.3 8.2A15.6 15.6 0 0 0 2.5 12S6 18 12 18c1.1 0 2.1-.2 3-.5" />
        <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      </>
    ),
    close: <path d="M6 6 18 18M18 6 6 18" />,
    refresh: (
      <>
        <path d="M20 7v5h-5" />
        <path d="M19.2 12a7.2 7.2 0 1 1-2-5" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
    timer: (
      <>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l3 2M9 2h6M12 2v3" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c.4-3.7 3-5.5 7-5.5s6.6 1.8 7 5.5" />
      </>
    ),
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

function translateError(error: unknown): string {
  const raw = error instanceof Error ? error.message : ''
  const dictionary: Record<string, string> = {
    'Invalid username or password': 'Identifiant ou mot de passe incorrect.',
    'This account is inactive': 'Ce compte est désactivé.',
    'Missing Authorization header': 'Votre session a expiré. Connectez-vous à nouveau.',
    'Invalid Authorization header': 'Votre session est invalide. Connectez-vous à nouveau.',
    'Invalid or expired token': 'Votre session a expiré. Connectez-vous à nouveau.',
    'Session is no longer valid': 'Votre session n’est plus valide. Connectez-vous à nouveau.',
    'Admin access required': 'Accès réservé aux administrateurs.',
    'Username and password are required': 'L’identifiant et le mot de passe sont obligatoires.',
    'Username must be 3-50 characters and use only letters, numbers, _, . or -':
      'L’identifiant doit contenir 3 à 50 caractères alphanumériques, _, . ou -.',
    'Password must be at least 8 characters': 'Le mot de passe doit contenir au moins 8 caractères.',
    'Full name must be between 1 and 100 characters': 'Le nom doit contenir entre 1 et 100 caractères.',
    'Username already exists': 'Cet identifiant existe déjà.',
    'User not found': 'Utilisateur introuvable.',
    'Work session not found': 'Session de travail introuvable.',
    'Date must be YYYY-MM-DD': 'La date doit être au format AAAA-MM-JJ.',
    'Time must be HH:MM': 'L’heure doit être au format HH:MM.',
    'Invalid start time': 'L’heure de début est invalide.',
    'Invalid end time': 'L’heure de fin est invalide.',
    'Start and end time must be different': 'L’heure de début et de fin doit être différente.',
    'Work session cannot exceed 24 hours': 'Une session ne peut pas dépasser 24 heures.',
    'Leave balance overflow': 'Le solde de congés est trop élevé.',
    'Days must not be zero': 'Le nombre de jours ne peut pas être zéro.',
    'Days value is too large': 'Le nombre de jours est trop élevé.',
    'Reason must be between 1 and 300 characters': 'Le motif doit contenir entre 1 et 300 caractères.',
    'Current password is required': 'Le mot de passe actuel est obligatoire.',
    'Current password is incorrect': 'Le mot de passe actuel est incorrect.',
    'You can only change your own password': 'Vous ne pouvez modifier que votre propre mot de passe.',
    'You cannot deactivate or demote your own admin account':
      'Vous ne pouvez pas désactiver ou rétrograder votre propre compte administrateur.',
    'Cannot add hours for another user': 'Vous ne pouvez pas ajouter d’heures pour un autre utilisateur.',
    "Cannot edit another user's work session": 'Vous ne pouvez pas modifier la session d’un autre utilisateur.',
    "Cannot delete another user's work session": 'Vous ne pouvez pas supprimer la session d’un autre utilisateur.',
    'Database error': 'Une erreur de base de données est survenue.',
  }
  if (!raw) return 'Une erreur est survenue.'
  return dictionary[raw] ?? `Une erreur est survenue : ${raw}`
}

function today(): string {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

function formatDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatLongDate(date: Date): string {
  return date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

function parseMonthKey(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return new Date(year, month - 1, 1)
}

function monthBounds(date: Date): { from: string; to: string } {
  const year = date.getFullYear()
  const month = date.getMonth()
  const lastDay = new Date(year, month + 1, 0).getDate()
  return {
    from: `${year}-${pad(month + 1)}-01`,
    to: `${year}-${pad(month + 1)}-${pad(lastDay)}`,
  }
}

function shiftMonth(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1)
}

function monthLabel(date: Date): string {
  return date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
}

function minutesBetween(start: string, end: string): number {
  const [startHour, startMinute] = start.split(':').map(Number)
  const [endHour, endMinute] = end.split(':').map(Number)
  if ([startHour, startMinute, endHour, endMinute].some((value) => Number.isNaN(value))) return 0
  let diff = endHour * 60 + endMinute - (startHour * 60 + startMinute)
  if (diff <= 0) diff += 24 * 60
  return diff
}

function useCountUp(value: number, duration = 700): number {
  const [display, setDisplay] = useState(value)
  const previous = useRef(value)

  useEffect(() => {
    const from = previous.current
    const started = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(from + (value - from) * eased))
      if (progress < 1) {
        frame = requestAnimationFrame(tick)
      } else {
        previous.current = value
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [duration, value])

  return display
}

function useClock(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

function AnimatedValue({ value, format }: { value: number; format: (value: number) => string }) {
  return <>{format(useCountUp(value))}</>
}

function Ring({
  value,
  size = 140,
  children,
}: {
  value: number
  size?: number
  children?: ReactNode
}) {
  const clamped = Math.max(0, Math.min(100, value))
  const radius = (size - 16) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - clamped / 100)

  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={radius} />
        <circle
          className="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      {children && <div className="ring-center">{children}</div>}
    </div>
  )
}

function Sparkline({ values, tone = 'blue' }: { values: number[]; tone?: Tone }) {
  const points = values.length > 0 ? values : [0, 0]
  const min = Math.min(...points)
  const max = Math.max(...points)
  const range = max - min || 1
  const coords = points.map((value, index) => {
    const x = points.length === 1 ? 100 : (index / (points.length - 1)) * 100
    const y = 34 - ((value - min) / range) * 28
    return `${x},${y}`
  })

  return (
    <svg className={`sparkline tone-${tone}`} viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <polygon className="spark-area" points={`0,40 ${coords.join(' ')} 100,40`} />
      <polyline className="spark-line" points={coords.join(' ')} />
    </svg>
  )
}

function Alert({ type, children }: { type: 'error' | 'success'; children: ReactNode }) {
  return (
    <div className={`alert ${type}`} role="status">
      <span className="alert-icon">
        <Icon name={type === 'error' ? 'alert' : 'check'} size={15} />
      </span>
      <span>{children}</span>
    </div>
  )
}

function SectionHead({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: IconName
  title: string
  subtitle: string
  action?: ReactNode
}) {
  return (
    <div className="section-head">
      <div className="section-title">
        <span className={`section-icon tone-${icon === 'shield' ? 'violet' : 'blue'}`}>
          <Icon name={icon} size={18} />
        </span>
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
      </div>
      {action}
    </div>
  )
}

function EmptyState({ title, hint, icon = 'calendar' }: { title: string; hint: string; icon?: IconName }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={23} />
      </span>
      <strong>{title}</strong>
      <span>{hint}</span>
    </div>
  )
}

function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'admin' | 'active' | 'inactive'
}) {
  return (
    <span className={`badge ${tone}`}>
      {(tone === 'active' || tone === 'inactive') && <span className="status-dot" />}
      {children}
    </span>
  )
}

function ConfirmDialog({
  title,
  message,
  onConfirm,
  onCancel,
}: {
  title: string
  message: string
  onConfirm: () => void
  onCancel: () => void
}) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onCancel])

  return (
    <div className="modal-backdrop" onMouseDown={onCancel}>
      <div className="modal-card" role="dialog" aria-modal="true" onMouseDown={(event) => event.stopPropagation()}>
        <span className="modal-icon">
          <Icon name="trash" size={22} />
        </span>
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="modal-actions">
          <button className="button ghost" onClick={onCancel}>Annuler</button>
          <button className="button danger" onClick={onConfirm}>Supprimer</button>
        </div>
      </div>
    </div>
  )
}

function Toast({ type, text, onClose }: { type: 'success' | 'error'; text: string; onClose: () => void }) {
  return (
    <div className={`toast ${type}`} role="status">
      <span className="toast-icon">
        <Icon name={type === 'success' ? 'check' : 'alert'} size={16} />
      </span>
      <span>{text}</span>
      <button onClick={onClose} aria-label="Fermer la notification">
        <Icon name="close" size={15} />
      </button>
    </div>
  )
}

function BootScreen() {
  return (
    <div className="boot-screen">
      <div className="boot-aura" />
      <div className="boot-mark">
        <Icon name="route" size={30} />
      </div>
      <strong>ChronoRoute</strong>
      <span>Préparation de votre espace…</span>
      <div className="boot-bar"><span /></div>
    </div>
  )
}

function Login({ onLogin }: { onLogin: (token: string, user: User) => void }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await api.login(username, password)
      onLogin(result.token, result.user)
    } catch (caught) {
      setError(translateError(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-noise" />
      <section className="login-card">
        <div className="login-brand">
          <span className="logo-mark">
            <Icon name="route" size={22} />
          </span>
          <div>
            <strong>ChronoRoute</strong>
            <span>Temps & congés, sans friction</span>
          </div>
        </div>

        <div className="login-heading">
          <span className="eyebrow"><span className="eyebrow-line" /> Accès sécurisé</span>
          <h1>Votre temps,<br />enfin sous contrôle.</h1>
          <p>Connectez-vous pour suivre vos heures, vos congés et votre équipe depuis un seul espace.</p>
        </div>

        <form onSubmit={submit} className="login-form">
          <label className="field">
            <span>Identifiant</span>
            <div className="input-shell">
              <span className="input-icon"><Icon name="user" size={17} /></span>
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                placeholder="Votre identifiant"
                required
              />
            </div>
          </label>

          <label className="field">
            <span>Mot de passe</span>
            <div className="input-shell">
              <span className="input-icon"><Icon name="key" size={17} /></span>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="Votre mot de passe"
                required
              />
              <button
                type="button"
                className="input-action"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} size={17} />
              </button>
            </div>
          </label>

          {error && <Alert type="error">{error}</Alert>}

          <button className="button primary sign-in" disabled={busy}>
            {busy ? 'Connexion en cours…' : 'Entrer dans l’espace'}
            {!busy && <Icon name="arrow" size={17} />}
          </button>
        </form>

        <div className="login-trust">
          <Icon name="shield" size={15} />
          <span>Mots de passe hachés · Sessions chiffrées</span>
        </div>
      </section>

      <LoginScene />
    </div>
  )
}

function LoginScene() {
  return (
    <section className="login-scene">
      <div className="scene-grid" />
      <div className="scene-orb scene-orb-one" />
      <div className="scene-orb scene-orb-two" />
      <div className="scene-beam" />

      <div className="scene-content">
        <div className="scene-top">
          <span className="scene-kicker"><Icon name="bolt" size={13} /> Registre de temps</span>
          <span className="live-pill"><span /> En direct</span>
        </div>

        <h2>Chaque minute<br />compte vraiment.</h2>
        <p>480 minutes travaillées deviennent automatiquement un jour de congé. Le reste est conservé pour la prochaine fois.</p>

        <div className="route-panel">
          <div className="route-track">
            <span className="route-fill" />
            <span className="route-truck"><Icon name="bolt" size={13} /></span>
            <i className="route-stop stop-one" />
            <i className="route-stop stop-two" />
            <i className="route-stop stop-three" />
          </div>
          <div className="route-labels">
            <span>08:00</span>
            <span>12:00</span>
            <span>16:00</span>
          </div>
          <div className="route-summary">
            <span>1 journée complète</span>
            <strong><AnimatedValue value={480} format={(value) => `${value} min`} /></strong>
          </div>
        </div>

        <div className="scene-metrics">
          <div>
            <strong><AnimatedValue value={1} format={(value) => `${value} jour`} /></strong>
            <span>gagné automatiquement</span>
          </div>
          <div>
            <strong><AnimatedValue value={0} format={(value) => `${value} min`} /></strong>
            <span>reportées plus tard</span>
          </div>
        </div>
      </div>

      <div className="floating-chip chip-one"><Icon name="spark" size={14} /> +1 jour</div>
      <div className="floating-chip chip-two"><Icon name="timer" size={14} /> 480 min</div>
      <div className="floating-chip chip-three"><Icon name="check" size={14} /> Synchronisé</div>
    </section>
  )
}

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('hours_trucker_token'))
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    if (!token) {
      setUser(null)
      setLoading(false)
      return () => {
        active = false
      }
    }
    setLoading(true)
    api
      .me()
      .then((current) => {
        if (active) setUser(current)
      })
      .catch(() => {
        if (active) {
          setStoredToken(null)
          setToken(null)
          setUser(null)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  function handleLogin(nextToken: string, nextUser: User): void {
    setStoredToken(nextToken)
    setToken(nextToken)
    setUser(nextUser)
    setLoading(false)
  }

  function handleLogout(): void {
    setStoredToken(null)
    setToken(null)
    setUser(null)
  }

  if (loading) return <BootScreen />
  if (!token || !user) return <Login onLogin={handleLogin} />
  return <MainApp user={user} onLogout={handleLogout} />
}

function MainApp({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [page, setPage] = useState<Page>('dashboard')
  const [reloadKey, setReloadKey] = useState(0)
  const [toast, setToast] = useState<{ id: number; type: 'success' | 'error'; text: string } | null>(null)

  const changed = useCallback(() => setReloadKey((value) => value + 1), [])
  const notify = useCallback<Notify>((type, text) => {
    setToast({ id: Date.now(), type, text })
  }, [])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(id)
  }, [toast])

  const items: Array<{ key: Page; label: string; icon: IconName; short: string }> = [
    { key: 'dashboard', label: 'Tableau de bord', icon: 'home', short: 'Accueil' },
    { key: 'hours', label: 'Heures de travail', icon: 'clock', short: 'Heures' },
    { key: 'analytics', label: 'Analyses', icon: 'chart', short: 'Analyses' },
    ...(user.role === 'admin'
      ? [{ key: 'users' as Page, label: 'Équipe', icon: 'users' as IconName, short: 'Équipe' }]
      : []),
    { key: 'settings', label: 'Paramètres', icon: 'settings', short: 'Réglages' },
  ]

  const currentLabel = items.find((item) => item.key === page)?.label ?? 'Tableau de bord'

  return (
    <div className="shell">
      <aside className="rail">
        <div className="rail-glow" />
        <div className="rail-brand">
          <span className="logo-mark">
            <Icon name="route" size={21} />
          </span>
          <div>
            <strong>ChronoRoute</strong>
            <span>Espace de travail</span>
          </div>
        </div>

        <div className="rail-label">Navigation</div>
        <nav className="rail-nav">
          {items.map((item) => (
            <button
              key={item.key}
              className={`rail-link ${page === item.key ? 'active' : ''}`}
              onClick={() => setPage(item.key)}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
              {page === item.key && <i className="rail-indicator" />}
            </button>
          ))}
        </nav>

        <div className="rail-promo">
          <Icon name="spark" size={17} />
          <strong>Rythme constant</strong>
          <span>8 h aujourd’hui = 1 jour de congé.</span>
          <div className="promo-track"><span /></div>
        </div>

        <div className="rail-footer">
          <div className="profile-card">
            <span className="avatar">{initials(user.full_name)}</span>
            <div>
              <strong>{user.full_name}</strong>
              <span>@{user.username}</span>
            </div>
          </div>
          <div className="profile-role">
            <Badge tone={user.role === 'admin' ? 'admin' : 'neutral'}>
              {user.role === 'admin' ? 'Administrateur' : 'Membre'}
            </Badge>
          </div>
          <button className="button ghost logout" onClick={onLogout}>
            <Icon name="logout" size={16} /> Déconnexion
          </button>
        </div>
      </aside>

      <div className="workspace">
        <Topbar label={currentLabel} user={user} onQuickAdd={() => setPage('hours')} />
        <main className="page" key={page}>
          {page === 'dashboard' && <DashboardPage user={user} reloadKey={reloadKey} />}
          {page === 'hours' && <HoursPage user={user} reloadKey={reloadKey} onChanged={changed} notify={notify} />}
          {page === 'analytics' && <AnalyticsPage user={user} reloadKey={reloadKey} />}
          {page === 'users' && (
            <UsersPage reloadKey={reloadKey} onChanged={changed} currentUserId={user.id} notify={notify} />
          )}
          {page === 'settings' && <SettingsPage user={user} onLogout={onLogout} />}
        </main>
      </div>

      <nav className="dock">
        {items.map((item) => (
          <button
            key={item.key}
            className={page === item.key ? 'dock-item active' : 'dock-item'}
            onClick={() => setPage(item.key)}
          >
            <Icon name={item.icon} size={20} />
            <span>{item.short}</span>
          </button>
        ))}
      </nav>

      {toast && (
        <Toast
          key={toast.id}
          type={toast.type}
          text={toast.text}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  )
}

function Topbar({
  label,
  user,
  onQuickAdd,
}: {
  label: string
  user: User
  onQuickAdd: () => void
}) {
  const now = useClock()

  return (
    <header className="topbar">
      <div className="breadcrumb">
        <span>Workspace</span>
        <i />
        <strong>{label}</strong>
      </div>
      <div className="topbar-actions">
        <div className="date-chip">
          <Icon name="calendar" size={15} />
          <span>{formatLongDate(now)}</span>
          <b>{formatClock(now)}</b>
        </div>
        <button className="button primary quick-add" onClick={onQuickAdd}>
          <Icon name="plus" size={16} /> Nouvelle session
        </button>
        <span className="topbar-avatar">{initials(user.full_name)}</span>
      </div>
    </header>
  )
}

function DashboardPage({ user, reloadKey }: { user: User; reloadKey: number }) {
  const [data, setData] = useState<Dashboard | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const [selected, setSelected] = useState(user.id)
  const [error, setError] = useState('')
  const [monthMinutes, setMonthMinutes] = useState<number | null>(null)
  const currentMonth = useMemo(() => monthBounds(new Date()), [])

  useEffect(() => {
    api
      .dashboard(user.role === 'admin' ? selected || undefined : undefined)
      .then(setData)
      .catch((caught) => setError(translateError(caught)))
  }, [reloadKey, selected, user.id, user.role])

  useEffect(() => {
    if (user.role !== 'admin') return
    api
      .users()
      .then(setUsers)
      .catch((caught) => setError(translateError(caught)))
  }, [reloadKey, user.role])

  useEffect(() => {
    if (user.role !== 'admin' || users.length === 0) return
    if (!users.some((candidate) => candidate.id === selected)) setSelected(users[0].id)
  }, [selected, user.role, users])

  useEffect(() => {
    let active = true
    api
      .sessions({
        userId: user.role === 'admin' ? selected || undefined : undefined,
        from: currentMonth.from,
        to: currentMonth.to,
      })
      .then((rows) => {
        if (active) setMonthMinutes(rows.reduce((sum, session) => sum + session.minutes, 0))
      })
      .catch(() => {
        if (active) setMonthMinutes(null)
      })
    return () => {
      active = false
    }
  }, [currentMonth.from, currentMonth.to, reloadKey, selected, user.role])

  const progress = data ? Math.min(100, Math.round((data.leave.remainder_minutes / 480) * 100)) : 0
  const weekValues = useMemo(
    () => (data?.recent_sessions ?? []).slice(0, 7).reverse().map((session) => session.minutes),
    [data],
  )

  return (
    <div className="page-stack">
      {error && <Alert type="error">{error}</Alert>}

      {user.role === 'admin' && (
        <div className="context-bar">
          <span className="context-icon"><Icon name="filter" size={17} /></span>
          <div>
            <strong>Vue du solde</strong>
            <span>Choisissez un membre de l’équipe à consulter</span>
          </div>
          <label className="field compact">
            <span>Membre</span>
            <select value={selected} onChange={(event) => setSelected(event.target.value)}>
              {users.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>{candidate.full_name}</option>
              ))}
            </select>
          </label>
        </div>
      )}

      {!data ? (
        <div className="loading-panel">
          <div className="loader-orbit"><span /></div>
          <p>Chargement du tableau de bord…</p>
        </div>
      ) : (
        <>
          <BalanceHero data={data} progress={progress} />

          <div className="metric-grid">
            <MetricCard
              label="Prochain jour"
              value={data.leave.remainder_minutes}
              format={formatMinutes}
              hint="minutes cumulées"
              icon="timer"
              tone="cyan"
              values={weekValues}
            />
            <MetricCard
              label="Ce mois-ci"
              value={monthMinutes ?? data.this_month_minutes}
              format={formatMinutes}
              hint="temps enregistré"
              icon="chart"
              tone="violet"
              values={weekValues}
            />
            <MetricCard
              label="Sessions"
              value={data.sessions_count}
              format={(value) => `${value}`}
              hint="pointages au total"
              icon="route"
              tone="blue"
              values={weekValues}
            />
            <MetricCard
              label="Congés gagnés"
              value={data.leave.total_earned_days}
              format={(value) => `${value}`}
              hint="jours accumulés"
              icon="spark"
              tone="amber"
              values={weekValues}
            />
          </div>

          <section className="panel">
            <SectionHead
              icon="clock"
              title="Activité récente"
              subtitle="Les dernières sessions enregistrées"
              action={<span className="count-pill">{data.recent_sessions.length} entrées</span>}
            />
            {data.recent_sessions.length === 0 ? (
              <EmptyState
                title="Aucune session pour le moment"
                hint="Ajoutez votre première journée de travail pour lancer le calcul."
              />
            ) : (
              <div className="activity-list">
                {data.recent_sessions.map((session) => (
                  <div className="activity-row" key={session.id}>
                    <span className="activity-dot" />
                    <div className="activity-date">
                      <strong>{formatDate(session.work_date)}</strong>
                      <span>{session.start_time} → {session.end_time}</span>
                    </div>
                    <div className="activity-note">{session.note || 'Journée de travail'}</div>
                    <span className="duration-pill">{formatMinutes(session.minutes)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function BalanceHero({ data, progress }: { data: Dashboard; progress: number }) {
  return (
    <section className="balance-hero">
      <div className="hero-shine" />
      <div className="hero-curve" />
      <div className="hero-copy">
        <span className="hero-kicker"><Icon name="wallet" size={14} /> Solde disponible</span>
        <div className="hero-amount">
          <AnimatedValue value={data.leave.balance_days} format={(value) => `${value}`} />
          <span>{plural(data.leave.balance_days, 'jour', 'jours')}</span>
        </div>
        <p>de congés accumulés, prêts à être utilisés.</p>
        <div className="hero-progress">
          <div className="hero-progress-head">
            <span>Vers le prochain jour</span>
            <strong>{progress}%</strong>
          </div>
          <div className="hero-progress-track"><span style={{ width: `${progress}%` }} /></div>
          <small>{formatMinutes(data.leave.remainder_minutes)} sur 8 h nécessaires</small>
        </div>
      </div>
      <div className="hero-visual">
        <Ring value={progress} size={170}>
          <div className="ring-content">
            <strong><AnimatedValue value={data.leave.remainder_minutes} format={(value) => `${value}`} /></strong>
            <span>min</span>
          </div>
        </Ring>
        <div className="hero-badge"><Icon name="bolt" size={14} /> 480 min = 1 jour</div>
      </div>
    </section>
  )
}

function MetricCard({
  label,
  value,
  format,
  hint,
  icon,
  tone,
  values,
}: {
  label: string
  value: number
  format: (value: number) => string
  hint: string
  icon: IconName
  tone: Tone
  values: number[]
}) {
  return (
    <article className={`metric-card tone-${tone}`}>
      <div className="metric-top">
        <span className="metric-icon"><Icon name={icon} size={18} /></span>
        <span className="metric-label">{label}</span>
      </div>
      <strong className="metric-value"><AnimatedValue value={value} format={format} /></strong>
      <span className="metric-hint">{hint}</span>
      <Sparkline values={values} tone={tone} />
    </article>
  )
}

function emptyForm(userId: string): SessionPayload {
  return {
    user_id: userId,
    work_date: today(),
    start_time: '08:00',
    end_time: '16:00',
    note: '',
  }
}

const presets = [
  { label: 'Standard', hours: '08:00 → 16:00', start: '08:00', end: '16:00' },
  { label: 'Début tôt', hours: '06:00 → 14:00', start: '06:00', end: '14:00' },
  { label: 'Fin tardive', hours: '14:00 → 22:00', start: '14:00', end: '22:00' },
  { label: 'Nuit', hours: '22:00 → 06:00', start: '22:00', end: '06:00' },
]

function HoursPage({
  user,
  reloadKey,
  onChanged,
  notify,
}: {
  user: User
  reloadKey: number
  onChanged: () => void
  notify: Notify
}) {
  const isAdmin = user.role === 'admin'
  const [sessions, setSessions] = useState<WorkSession[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [form, setForm] = useState<SessionPayload>(() => emptyForm(user.id))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [filters, setFilters] = useState({ userId: '', from: '', to: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<WorkSession | null>(null)

  const loadSessions = useCallback(async (): Promise<void> => {
    const rows = await api.sessions({
      userId: isAdmin ? filters.userId || undefined : undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
    })
    setSessions(rows)
  }, [filters.from, filters.to, filters.userId, isAdmin])

  useEffect(() => {
    loadSessions().catch((caught) => setError(translateError(caught)))
  }, [loadSessions, reloadKey])

  useEffect(() => {
    if (!isAdmin) return
    api
      .users()
      .then(setUsers)
      .catch((caught) => setError(translateError(caught)))
  }, [isAdmin, reloadKey])

  const previewMinutes = minutesBetween(form.start_time, form.end_time)
  const previewDays = Math.floor(previewMinutes / 480)

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const payload: SessionPayload = {
        user_id: isAdmin ? form.user_id : undefined,
        work_date: form.work_date,
        start_time: form.start_time,
        end_time: form.end_time,
        note: form.note?.trim() || undefined,
      }
      if (editingId) {
        await api.updateSession(editingId, payload)
        notify('success', 'Session mise à jour.')
      } else {
        await api.createSession(payload)
        notify('success', 'Session enregistrée. Solde de congés mis à jour.')
      }
      setForm(emptyForm(form.user_id ?? user.id))
      setEditingId(null)
      onChanged()
      await loadSessions()
    } catch (caught) {
      const message = translateError(caught)
      setError(message)
      notify('error', message)
    } finally {
      setBusy(false)
    }
  }

  function edit(session: WorkSession): void {
    setEditingId(session.id)
    setForm({
      user_id: session.user_id,
      work_date: session.work_date,
      start_time: session.start_time,
      end_time: session.end_time,
      note: session.note ?? '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEdit(): void {
    setEditingId(null)
    setForm(emptyForm(user.id))
  }

  async function remove(): Promise<void> {
    if (!pendingDelete) return
    const target = pendingDelete
    setPendingDelete(null)
    setError('')
    try {
      await api.deleteSession(target.id)
      notify('success', 'Session supprimée. Solde ajusté automatiquement.')
      onChanged()
      await loadSessions()
    } catch (caught) {
      const message = translateError(caught)
      setError(message)
      notify('error', message)
    }
  }

  const totalShown = sessions.reduce((sum, session) => sum + session.minutes, 0)
  const leaveEquivalent = Math.floor(totalShown / 480)
  const averageShown = sessions.length > 0 ? Math.round(totalShown / sessions.length) : 0

  return (
    <div className="page-stack">
      {error && <Alert type="error">{error}</Alert>}

      <div className="hours-kpis">
        <div>
          <span>Sessions affichées</span>
          <strong>{sessions.length}</strong>
        </div>
        <div>
          <span>Durée affichée</span>
          <strong>{formatMinutes(totalShown)}</strong>
        </div>
        <div>
          <span>Moyenne par session</span>
          <strong>{formatMinutes(averageShown)}</strong>
        </div>
        <div>
          <span>Équivalent congés</span>
          <strong>{leaveEquivalent} {plural(leaveEquivalent, 'jour', 'jours')}</strong>
        </div>
      </div>

      <section className="panel entry-panel">
        <SectionHead
          icon={editingId ? 'edit' : 'plus'}
          title={editingId ? 'Modifier une session' : 'Nouvelle session de travail'}
          subtitle="Chaque tranche de 8 h ajoute un jour de congé"
          action={editingId && <span className="count-pill editing">Modification</span>}
        />

        <div className="entry-layout">
          <form onSubmit={submit} className="entry-form">
            <div className="preset-block">
              <span className="block-label">Horaires rapides</span>
              <div className="preset-row">
                {presets.map((preset) => {
                  const active = form.start_time === preset.start && form.end_time === preset.end
                  return (
                    <button
                      type="button"
                      key={preset.label}
                      className={`preset ${active ? 'active' : ''}`}
                      onClick={() => setForm({ ...form, start_time: preset.start, end_time: preset.end })}
                    >
                      <strong>{preset.label}</strong>
                      <span>{preset.hours}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="form-grid">
              {isAdmin && (
                <label className="field">
                  <span>Membre concerné</span>
                  <select
                    value={form.user_id ?? ''}
                    onChange={(event) => setForm({ ...form, user_id: event.target.value })}
                    required
                  >
                    {users.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>{candidate.full_name}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field">
                <span>Date</span>
                <input
                  type="date"
                  value={form.work_date}
                  onChange={(event) => setForm({ ...form, work_date: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                <span>Début</span>
                <input
                  type="time"
                  value={form.start_time}
                  onChange={(event) => setForm({ ...form, start_time: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                <span>Fin</span>
                <input
                  type="time"
                  value={form.end_time}
                  onChange={(event) => setForm({ ...form, end_time: event.target.value })}
                  required
                />
              </label>
              <label className="field full-width">
                <span>Note (facultatif)</span>
                <input
                  value={form.note ?? ''}
                  onChange={(event) => setForm({ ...form, note: event.target.value })}
                  placeholder="Exemple : tournée de livraison"
                />
              </label>
            </div>

            <div className="form-actions">
              {editingId && (
                <button type="button" className="button ghost" onClick={cancelEdit}>
                  Annuler
                </button>
              )}
              <button className="button primary" disabled={busy}>
                {busy ? 'Enregistrement…' : editingId ? 'Mettre à jour' : 'Enregistrer la session'}
                {!busy && <Icon name="arrow" size={16} />}
              </button>
            </div>
          </form>

          <aside className="entry-preview">
            <span className="preview-kicker">Aperçu en direct</span>
            <Ring value={Math.min(100, (previewMinutes / 480) * 100)} size={132}>
              <div className="ring-content">
                <strong><AnimatedValue value={previewMinutes} format={(value) => `${value}`} /></strong>
                <span>min</span>
              </div>
            </Ring>
            <strong className="preview-duration">{formatMinutes(previewMinutes)}</strong>
            <p>
              {previewDays > 0
                ? `Cette session ajoute ${previewDays} ${plural(previewDays, 'jour', 'jours')} de congé.`
                : 'Cette session alimente le solde pour le prochain jour.'}
            </p>
            <div className="preview-track"><span style={{ width: `${Math.min(100, (previewMinutes / 480) * 100)}%` }} /></div>
            <small>{previewMinutes % 480} min reportées après ce jour</small>
          </aside>
        </div>
      </section>

      <section className="panel">
        <SectionHead
          icon="filter"
          title="Historique des sessions"
          subtitle={`${sessions.length} ${plural(sessions.length, 'session', 'sessions')} · ${formatMinutes(totalShown)} enregistrées`}
          action={<span className="count-pill"><Icon name="filter" size={13} /> Filtres</span>}
        />

        <div className="filter-bar">
          {isAdmin && (
            <label className="field compact">
              <span>Membre</span>
              <select
                value={filters.userId}
                onChange={(event) => setFilters({ ...filters, userId: event.target.value })}
              >
                <option value="">Tous les membres</option>
                {users.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>{candidate.full_name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="field compact">
            <span>Du</span>
            <input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} />
          </label>
          <label className="field compact">
            <span>Au</span>
            <input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} />
          </label>
          <button className="button ghost reset-filter" onClick={() => setFilters({ userId: '', from: '', to: '' })}>
            <Icon name="refresh" size={15} /> Réinitialiser
          </button>
        </div>

        {sessions.length === 0 ? (
          <EmptyState title="Aucune session trouvée" hint="Modifiez les filtres ou ajoutez une nouvelle session." icon="filter" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  {isAdmin && <th>Membre</th>}
                  <th>Horaires</th>
                  <th>Durée</th>
                  <th>Note</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id}>
                    <td><strong>{formatDate(session.work_date)}</strong></td>
                    {isAdmin && <td>{session.user_name}</td>}
                    <td className="mono">{session.start_time} → {session.end_time}</td>
                    <td><span className="duration-pill">{formatMinutes(session.minutes)}</span></td>
                    <td className="muted">{session.note || '—'}</td>
                    <td>
                      <div className="row-actions">
                        <button className="icon-button" onClick={() => edit(session)}>
                          <Icon name="edit" size={14} /> Modifier
                        </button>
                        <button className="icon-button danger" onClick={() => setPendingDelete(session)}>
                          <Icon name="trash" size={14} /> Supprimer
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pendingDelete && (
        <ConfirmDialog
          title="Supprimer cette session ?"
          message={`La session du ${formatDate(pendingDelete.work_date)} sera retirée et le solde de congés sera recalculé.`}
          onConfirm={() => void remove()}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  )
}

function UsersPage({
  reloadKey,
  onChanged,
  currentUserId,
  notify,
}: {
  reloadKey: number
  onChanged: () => void
  currentUserId: string
  notify: Notify
}) {
  const [users, setUsers] = useState<User[]>([])
  const [form, setForm] = useState({ username: '', password: '', full_name: '', role: 'user' as Role })
  const [resetFor, setResetFor] = useState<string | null>(null)
  const [resetPassword, setResetPassword] = useState('')
  const [adjustFor, setAdjustFor] = useState<string | null>(null)
  const [days, setDays] = useState('1')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const loadUsers = useCallback(async (): Promise<void> => {
    setUsers(await api.users())
  }, [])

  useEffect(() => {
    loadUsers().catch((caught) => setError(translateError(caught)))
  }, [loadUsers, reloadKey])

  async function run(action: () => Promise<unknown>, message: string): Promise<boolean> {
    setBusy(true)
    setError('')
    try {
      await action()
      notify('success', message)
      onChanged()
      await loadUsers()
      return true
    } catch (caught) {
      const translated = translateError(caught)
      setError(translated)
      notify('error', translated)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function create(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const ok = await run(async () => {
      await api.createUser(form)
      setForm({ username: '', password: '', full_name: '', role: 'user' })
    }, 'Compte créé avec succès.')
    if (ok) notify('success', 'Nouveau membre ajouté à l’équipe.')
  }

  const activeCount = users.filter((account) => account.active).length
  const adminCount = users.filter((account) => account.role === 'admin').length
  const totalLeave = users.reduce((sum, account) => sum + account.leave.balance_days, 0)

  return (
    <div className="page-stack">
      {error && <Alert type="error">{error}</Alert>}

      <div className="summary-grid">
        <div className="summary-card tone-blue">
          <span className="summary-icon"><Icon name="users" size={19} /></span>
          <div>
            <strong><AnimatedValue value={users.length} format={(value) => `${value}`} /></strong>
            <span>comptes créés</span>
          </div>
        </div>
        <div className="summary-card tone-green">
          <span className="summary-icon"><Icon name="check" size={19} /></span>
          <div>
            <strong><AnimatedValue value={activeCount} format={(value) => `${value}`} /></strong>
            <span>accès autorisés</span>
          </div>
        </div>
        <div className="summary-card tone-violet">
          <span className="summary-icon"><Icon name="shield" size={19} /></span>
          <div>
            <strong><AnimatedValue value={adminCount} format={(value) => `${value}`} /></strong>
            <span>administrateurs</span>
          </div>
        </div>
        <div className="summary-card tone-amber">
          <span className="summary-icon"><Icon name="wallet" size={19} /></span>
          <div>
            <strong><AnimatedValue value={totalLeave} format={(value) => `${value}`} /></strong>
            <span>jours de congés</span>
          </div>
        </div>
      </div>

      <section className="panel">
        <SectionHead icon="plus" title="Créer un compte" subtitle="Ajoutez un membre et définissez son accès" />
        <form onSubmit={create} className="form-grid">
          <label className="field">
            <span>Nom complet</span>
            <input
              value={form.full_name}
              onChange={(event) => setForm({ ...form, full_name: event.target.value })}
              placeholder="Ex. Camille Martin"
              required
            />
          </label>
          <label className="field">
            <span>Identifiant</span>
            <input
              value={form.username}
              onChange={(event) => setForm({ ...form, username: event.target.value })}
              autoCapitalize="none"
              placeholder="camille.martin"
              required
            />
          </label>
          <label className="field">
            <span>Mot de passe</span>
            <input
              type="password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              placeholder="8 caractères minimum"
              required
            />
          </label>
          <label className="field">
            <span>Rôle</span>
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as Role })}>
              <option value="user">Membre</option>
              <option value="admin">Administrateur</option>
            </select>
          </label>
          <div className="form-actions full-width">
            <button className="button primary" disabled={busy}>
              <Icon name="plus" size={16} /> Créer le compte
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <SectionHead
          icon="users"
          title="Membres de l’équipe"
          subtitle="Gestion des accès, mots de passe et soldes"
          action={<span className="count-pill">{users.length} comptes</span>}
        />

        {users.length === 0 ? (
          <EmptyState title="Aucun compte" hint="Créez un premier compte pour commencer." icon="users" />
        ) : (
          <div className="table-wrap">
            <table className="table users-table">
              <thead>
                <tr>
                  <th>Membre</th>
                  <th>Rôle</th>
                  <th>Statut</th>
                  <th>Congés</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((account) => (
                  <tr key={account.id}>
                    <td>
                      <div className="user-cell">
                        <span className="avatar small-avatar">{initials(account.full_name)}</span>
                        <div>
                          <strong>{account.full_name}</strong>
                          <span>@{account.username}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge tone={account.role === 'admin' ? 'admin' : 'neutral'}>
                        {account.role === 'admin' ? 'Admin' : 'Membre'}
                      </Badge>
                    </td>
                    <td>
                      <Badge tone={account.active ? 'active' : 'inactive'}>
                        {account.active ? 'Actif' : 'Inactif'}
                      </Badge>
                    </td>
                    <td>
                      <strong>{account.leave.balance_days} {plural(account.leave.balance_days, 'jour', 'jours')}</strong>
                      <span className="muted small-text"> + {formatMinutes(account.leave.remainder_minutes)}</span>
                    </td>
                    <td>
                      <div className="row-actions wrap">
                        <button
                          className="icon-button"
                          disabled={busy || account.id === currentUserId}
                          onClick={() =>
                            void run(
                              () => api.updateUser(account.id, { active: !account.active }),
                              account.active ? 'Compte désactivé.' : 'Compte activé.',
                            )
                          }
                        >
                          {account.active ? 'Désactiver' : 'Activer'}
                        </button>
                        <button
                          className="icon-button"
                          disabled={busy || account.id === currentUserId}
                          onClick={() =>
                            void run(
                              () => api.updateUser(account.id, { role: account.role === 'admin' ? 'user' : 'admin' }),
                              'Rôle mis à jour.',
                            )
                          }
                        >
                          {account.role === 'admin' ? 'Rétrograder' : 'Promouvoir'}
                        </button>
                        <button
                          className="icon-button"
                          onClick={() => {
                            setResetFor(resetFor === account.id ? null : account.id)
                            setResetPassword('')
                            setAdjustFor(null)
                          }}
                        >
                          <Icon name="key" size={14} /> Mot de passe
                        </button>
                        <button
                          className="icon-button"
                          onClick={() => {
                            setAdjustFor(adjustFor === account.id ? null : account.id)
                            setDays('1')
                            setReason('')
                            setResetFor(null)
                          }}
                        >
                          <Icon name="calendar" size={14} /> Ajuster congés
                        </button>
                      </div>

                      {resetFor === account.id && (
                        <form
                          className="inline-form"
                          onSubmit={(event) => {
                            event.preventDefault()
                            void run(
                              () => api.changePassword(account.id, null, resetPassword),
                              'Mot de passe réinitialisé.',
                            ).then((ok) => {
                              if (ok) setResetFor(null)
                            })
                          }}
                        >
                          <input
                            type="password"
                            value={resetPassword}
                            onChange={(event) => setResetPassword(event.target.value)}
                            placeholder="Nouveau mot de passe temporaire"
                            required
                          />
                          <button className="button small" disabled={busy}>Valider</button>
                        </form>
                      )}

                      {adjustFor === account.id && (
                        <form
                          className="inline-form"
                          onSubmit={(event) => {
                            event.preventDefault()
                            void run(
                              () => api.adjustLeave(account.id, Number(days), reason),
                              'Solde de congés ajusté.',
                            ).then((ok) => {
                              if (ok) setAdjustFor(null)
                            })
                          }}
                        >
                          <input
                            type="number"
                            value={days}
                            onChange={(event) => setDays(event.target.value)}
                            placeholder="Jours"
                            required
                          />
                          <input
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            placeholder="Motif"
                            required
                          />
                          <button className="button small" disabled={busy}>Appliquer</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

type DayPoint = {
  day: number
  date: string
  minutes: number
  future: boolean
}

function AnalyticsPage({ user, reloadKey }: { user: User; reloadKey: number }) {
  const isAdmin = user.role === 'admin'
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [selected, setSelected] = useState(user.id)
  const [users, setUsers] = useState<User[]>([])
  const [sessions, setSessions] = useState<WorkSession[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeDay, setActiveDay] = useState<number | null>(null)

  const bounds = useMemo(() => monthBounds(month), [month])
  const isCurrentMonth = monthKey(month) === monthKey(new Date())

  useEffect(() => {
    if (!isAdmin) return
    api
      .users()
      .then(setUsers)
      .catch((caught) => setError(translateError(caught)))
  }, [isAdmin, reloadKey])

  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .sessions({
        userId: isAdmin ? selected || undefined : undefined,
        from: bounds.from,
        to: bounds.to,
      })
      .then((rows) => {
        if (active) {
          setSessions(rows)
          setActiveDay(null)
        }
      })
      .catch((caught) => {
        if (active) setError(translateError(caught))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [bounds.from, bounds.to, isAdmin, reloadKey, selected])

  useEffect(() => {
    if (!isAdmin || users.length === 0) return
    if (!users.some((candidate) => candidate.id === selected)) setSelected(users[0].id)
  }, [isAdmin, selected, users])

  const days = useMemo<DayPoint[]>(() => {
    const byDate = new Map<string, number>()
    sessions.forEach((session) => {
      byDate.set(session.work_date, (byDate.get(session.work_date) ?? 0) + session.minutes)
    })
    const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
    const todayNumber = isCurrentMonth ? new Date().getDate() : 0
    return Array.from({ length: lastDay }, (_, index) => {
      const day = index + 1
      const date = `${month.getFullYear()}-${pad(month.getMonth() + 1)}-${pad(day)}`
      return {
        day,
        date,
        minutes: byDate.get(date) ?? 0,
        future: isCurrentMonth && day > todayNumber,
      }
    })
  }, [isCurrentMonth, month, sessions])

  const workedDays = days.filter((day) => day.minutes > 0)
  const totalMinutes = workedDays.reduce((sum, day) => sum + day.minutes, 0)
  const averageMinutes = workedDays.length > 0 ? Math.round(totalMinutes / workedDays.length) : 0
  const bestDay = workedDays.reduce<DayPoint | null>(
    (best, day) => (!best || day.minutes > best.minutes ? day : best),
    null,
  )
  const scale = Math.max(480, Math.ceil(Math.max(0, ...days.map((day) => day.minutes)) / 480) * 480)
  const leaveEarned = Math.floor(totalMinutes / 480)
  const elapsedDays = days.filter((day) => !day.future).length || 1
  const regularity = Math.round((workedDays.length / elapsedDays) * 100)
  const remainder = totalMinutes % 480

  return (
    <div className="page-stack">
      <div className="analytics-toolbar">
        <div className="month-switcher">
          <button
            className="month-nav flip"
            onClick={() => setMonth((value) => shiftMonth(value, -1))}
            aria-label="Mois précédent"
          >
            <Icon name="arrow" size={17} />
          </button>
          <div className="month-current">
            <span>Période analysée</span>
            <input
              type="month"
              value={monthKey(month)}
              onChange={(event) => {
                const target = parseMonthKey(event.target.value)
                if (target) setMonth(target)
              }}
              aria-label="Choisir un mois"
            />
          </div>
          <button
            className="month-nav"
            onClick={() => setMonth((value) => shiftMonth(value, 1))}
            aria-label="Mois suivant"
          >
            <Icon name="arrow" size={17} />
          </button>
        </div>

        {isAdmin && (
          <label className="field compact analytics-member">
            <span>Membre</span>
            <select value={selected} onChange={(event) => setSelected(event.target.value)}>
              {users.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>{candidate.full_name}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      {error && <Alert type="error">{error}</Alert>}

      {loading ? (
        <div className="loading-panel">
          <div className="loader-orbit"><span /></div>
          <p>Construction du graphique…</p>
        </div>
      ) : (
        <>
          <div className="analytics-summary">
            <AnalyticsTile
              icon="timer"
              tone="cyan"
              label="Total travaillé"
              value={formatMinutes(totalMinutes)}
              hint="sur la période"
            />
            <AnalyticsTile
              icon="calendar"
              tone="blue"
              label="Jours actifs"
              value={`${workedDays.length}`}
              hint={`sur ${elapsedDays} jours`}
            />
            <AnalyticsTile
              icon="chart"
              tone="violet"
              label="Moyenne"
              value={formatMinutes(averageMinutes)}
              hint="par jour travaillé"
            />
            <AnalyticsTile
              icon="spark"
              tone="amber"
              label="Équivalent congés"
              value={`${leaveEarned} ${plural(leaveEarned, 'jour', 'jours')}`}
              hint="selon 8 h / jour"
            />
          </div>

          <section className="panel chart-panel">
            <SectionHead
              icon="chart"
              title="Heures travaillées par jour"
              subtitle={`Histogramme du ${monthLabel(month)}`}
              action={<span className="count-pill">{workedDays.length} jours avec heures</span>}
            />

            <MonthlyChart days={days} scale={scale} activeDay={activeDay} onSelect={setActiveDay} />

            {totalMinutes === 0 && (
              <div className="chart-empty-note">
                <Icon name="info" size={16} />
                Aucune session enregistrée sur cette période. Les barres apparaîtront dès que des heures seront ajoutées.
              </div>
            )}

            <div className="chart-legend">
              <span><i className="legend-dot worked" /> Heures travaillées</span>
              <span><i className="legend-dot empty" /> Sans session</span>
              <span><i className="legend-dot future" /> À venir</span>
              <span className="legend-hint">Survolez une barre pour voir le détail</span>
            </div>
          </section>

          <section className="panel insight-panel">
            <SectionHead
              icon="spark"
              title="Lecture du mois"
              subtitle="Ce que racontent vos heures"
            />
            <div className="insight-grid">
              <div className="insight-item">
                <span>Jour le plus long</span>
                <strong>{bestDay ? formatDate(bestDay.date) : '—'}</strong>
                <small>{bestDay ? formatMinutes(bestDay.minutes) : 'Aucune donnée'}</small>
              </div>
              <div className="insight-item">
                <span>Régularité</span>
                <strong>{regularity} %</strong>
                <small>des jours écoulés travaillés</small>
              </div>
              <div className="insight-item">
                <span>Prochain jour de congé</span>
                <strong>{formatMinutes(remainder)}</strong>
                <small>encore nécessaires</small>
              </div>
              <div className="insight-item wide">
                <span>Élan du mois</span>
                <strong>{leaveEarned} {plural(leaveEarned, 'jour', 'jours')} en équivalent congé</strong>
                <div className="insight-progress">
                  <span style={{ width: `${scale > 0 ? Math.min(100, (remainder / 480) * 100) : 0}%` }} />
                </div>
                <small>{formatMinutes(remainder)} sur 8 h vers le prochain jour</small>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

function AnalyticsTile({
  icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: IconName
  tone: Tone
  label: string
  value: string
  hint: string
}) {
  return (
    <div className={`analytics-tile tone-${tone}`}>
      <span className="analytics-icon"><Icon name={icon} size={19} /></span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{hint}</small>
      </div>
    </div>
  )
}

function MonthlyChart({
  days,
  scale,
  activeDay,
  onSelect,
}: {
  days: DayPoint[]
  scale: number
  activeDay: number | null
  onSelect: (day: number | null) => void
}) {
  const ticks = [scale, scale * 0.75, scale * 0.5, scale * 0.25, 0]

  return (
    <div className="monthly-chart">
      <div className="chart-y">
        {ticks.map((tick, index) => (
          <span key={index}>{formatMinutes(Math.round(tick))}</span>
        ))}
      </div>
      <div className="chart-main">
        <div className="chart-gridlines">
          {ticks.map((_, index) => (
            <i className="chart-gridline" key={index} />
          ))}
        </div>
        <div className="chart-bars" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
          {days.map((day) => {
            const height = day.minutes > 0 ? Math.max(4, (day.minutes / scale) * 100) : 0
            return (
              <button
                type="button"
                key={day.day}
                className={`chart-day ${day.future ? 'future' : ''} ${activeDay === day.day ? 'active' : ''}`}
                onMouseEnter={() => onSelect(day.day)}
                onFocus={() => onSelect(day.day)}
                onClick={() => onSelect(day.day)}
                aria-label={`${formatDate(day.date)} : ${formatMinutes(day.minutes)}`}
              >
                <span className="chart-bar-track">
                  <span className="chart-bar" style={{ height: `${height}%` }} />
                </span>
                <span className="chart-day-label">{day.day % 5 === 1 ? day.day : ''}</span>
                <span className="chart-tooltip">
                  <strong>{formatDate(day.date)}</strong>
                  <span>{formatMinutes(day.minutes)}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function SettingsPage({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError('')
    setMessage('')
    if (newPassword !== confirmPassword) {
      setError('Les nouveaux mots de passe ne correspondent pas.')
      return
    }
    setBusy(true)
    try {
      const result = await api.changePassword(user.id, currentPassword, newPassword)
      setMessage(result.message === 'Password updated' ? 'Mot de passe mis à jour. Reconnexion…' : result.message)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      window.setTimeout(onLogout, 900)
    } catch (caught) {
      setError(translateError(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="settings-layout">
      <section className="panel settings-card">
        <SectionHead
          icon="shield"
          title="Sécurité du compte"
          subtitle="Modifiez votre mot de passe en toute sécurité"
        />
        <form onSubmit={submit} className="settings-form">
          <label className="field">
            <span>Mot de passe actuel</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <label className="field">
            <span>Nouveau mot de passe</span>
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          <label className="field">
            <span>Confirmer le mot de passe</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              required
            />
          </label>
          {error && <Alert type="error">{error}</Alert>}
          {message && <Alert type="success">{message}</Alert>}
          <button className="button primary" disabled={busy}>
            <Icon name="key" size={16} /> {busy ? 'Enregistrement…' : 'Mettre à jour'}
          </button>
        </form>
      </section>

      <aside className="settings-aside">
        <div className="security-note">
          <span className="note-icon"><Icon name="shield" size={22} /></span>
          <strong>Vos identifiants restent privés</strong>
          <p>Les mots de passe sont stockés sous forme de hachages Argon2. Toute modification déconnecte immédiatement les sessions actives.</p>
          <div className="security-steps">
            <span><Icon name="check" size={14} /> Hachage Argon2</span>
            <span><Icon name="check" size={14} /> JWT signé</span>
            <span><Icon name="check" size={14} /> Rôles vérifiés</span>
          </div>
        </div>
        <div className="account-card">
          <div className="profile-card">
            <span className="avatar">{initials(user.full_name)}</span>
            <div>
              <strong>{user.full_name}</strong>
              <span>@{user.username}</span>
            </div>
          </div>
          <div className="account-rows">
            <span>Rôle <strong>{user.role === 'admin' ? 'Administrateur' : 'Membre'}</strong></span>
            <span>Statut <strong>{user.active ? 'Actif' : 'Inactif'}</strong></span>
            <span>Congés <strong>{user.leave.balance_days} {plural(user.leave.balance_days, 'jour', 'jours')}</strong></span>
            <span>Membre depuis <strong>{formatDate(user.created_at.slice(0, 10))}</strong></span>
          </div>
        </div>
      </aside>
    </div>
  )
}
