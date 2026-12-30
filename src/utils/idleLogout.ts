/** Fixed 24-hour session logout: follows JWT exp (or fixed login deadline) and never renews on activity. */
export const IDLE_TIMEOUT_MS = 24 * 60 * 60 * 1000
interface Options {
  project: string
  onTimeout: () => void
  window?: Window
  document?: Document
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  now?: () => number
}
export function createIdleLogout(options: Options) {
  const win = options.window || window
  const doc = options.document || document
  const storage = options.storage || win.localStorage
  const now = options.now || Date.now
  let owner = '', key = '', deadline = 0
  let timer: number | undefined
  let listening = false
  function currentOwner(): string {
    try {
      if (!storage.getItem('token')) return ''
      const user = JSON.parse(storage.getItem('user') || 'null')
      if (!user || typeof user !== 'object') return ''
      if (typeof user.id === 'number' || typeof user.id === 'string') return 'id:' + user.id
      return typeof user.username === 'string' && user.username ? 'name:' + user.username : ''
    } catch { return '' }
  }
  function readTokenDeadline(): number {
    try {
      const token = storage.getItem('token')
      if (!token || typeof atob !== 'function') return 0
      const part = token.split('.')[1]
      if (!part) return 0
      const base64 = part.replace(/-/g, '+').replace(/_/g, '/')
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
      const payload = JSON.parse(atob(padded))
      return typeof payload?.exp === 'number' && Number.isFinite(payload.exp) && payload.exp > 0
        ? payload.exp * 1000
        : 0
    } catch { return 0 }
  }
  function readStoredDeadline(): number {
    try {
      const value = Number(storage.getItem(key))
      return Number.isFinite(value) && value > 0 && value <= now() + IDLE_TIMEOUT_MS ? value : 0
    } catch { return 0 }
  }
  function persist() {
    if (!key || !deadline) return
    try { storage.setItem(key, String(deadline)) } catch { /* Memory-only tracking still works. */ }
  }
  function schedule() {
    if (timer !== undefined) win.clearTimeout(timer)
    timer = win.setTimeout(check, Math.max(1, Math.min(0x7fffffff, deadline - now())))
  }
  function stop(clear = false) {
    if (timer !== undefined) win.clearTimeout(timer)
    timer = undefined
    if (listening) {
      doc.removeEventListener('visibilitychange', wake)
      win.removeEventListener('focus', wake)
      win.removeEventListener('pageshow', wake)
      win.removeEventListener('storage', sync)
    }
    if (clear && key) { try { storage.removeItem(key) } catch { /* best effort */ } }
    listening = false
    owner = key = ''
    deadline = 0
  }
  function check(): boolean {
    if (!owner) return false
    const next = currentOwner()
    if (!next) { stop(); return false }
    if (next !== owner) { start(true); return false }
    const tokenDeadline = readTokenDeadline()
    if (tokenDeadline > 0) deadline = tokenDeadline
    // A backwards clock adjustment cannot extend the deadline beyond one session window.
    if (deadline > now() + IDLE_TIMEOUT_MS) { deadline = now() + IDLE_TIMEOUT_MS; persist() }
    if (!deadline || now() >= deadline) {
      stop(true)
      options.onTimeout()
      return false
    }
    schedule()
    return true
  }
  function wake() { if (doc.visibilityState !== 'hidden') check() }
  function sync(event: StorageEvent) {
    if (event.key === key || event.key === 'token' || event.key === 'user' || event.key === null) check()
  }
  function start(reset = false) {
    const next = currentOwner()
    if (!next) { stop(); return }
    if (owner === next && !reset) { check(); return }
    stop()
    owner = next
    key = 'user-session-deadline:v1:' + options.project + ':' + encodeURIComponent(owner)
    const tokenDeadline = readTokenDeadline()
    deadline = tokenDeadline > 0
      ? tokenDeadline
      : (reset ? now() + IDLE_TIMEOUT_MS : (readStoredDeadline() || now() + IDLE_TIMEOUT_MS))
    if (!check()) return
    persist()
    doc.addEventListener('visibilitychange', wake)
    win.addEventListener('focus', wake)
    win.addEventListener('pageshow', wake)
    win.addEventListener('storage', sync)
    listening = true
  }
  return { start, stop }
}
