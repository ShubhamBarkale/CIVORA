/**
 * AuthContext — application-wide authentication state.
 *
 * Token storage: localStorage.
 *   SECURITY NOTE: localStorage is accessible to any JavaScript running on
 *   this origin, making tokens vulnerable to XSS attacks. For a production
 *   deployment, replace this with HttpOnly cookies (requires backend support:
 *   Set-Cookie header on login, cookie-based JWT authentication middleware,
 *   and a CSRF token for mutating requests).
 *   This approach is acceptable for an academic prototype.
 *
 * Session restoration on mount:
 *   1. Read access + refresh tokens from localStorage.
 *   2. Try GET /api/auth/me/ with the stored access token.
 *   3. If 401 and a refresh token exists, try POST /api/auth/token/refresh/.
 *   4. If refresh succeeds, store the new tokens and retry GET /api/auth/me/.
 *   5. If refresh fails, clear storage and render as unauthenticated.
 *   isLoading stays true until this sequence completes so ProtectedRoute
 *   never flashes a redirect before the check finishes.
 */

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../services/api'

// ── Storage keys ──────────────────────────────────────────────────────────────
const KEY_ACCESS  = 'civora_access'
const KEY_REFRESH = 'civora_refresh'

// ── Context ───────────────────────────────────────────────────────────────────
export const AuthContext = createContext(null)

// ── Helper: read / write / clear storage ─────────────────────────────────────
const storage = {
  getAccess:    () => localStorage.getItem(KEY_ACCESS),
  getRefresh:   () => localStorage.getItem(KEY_REFRESH),
  set:          (access, refresh) => {
    localStorage.setItem(KEY_ACCESS,  access)
    localStorage.setItem(KEY_REFRESH, refresh)
  },
  clear:        () => {
    localStorage.removeItem(KEY_ACCESS)
    localStorage.removeItem(KEY_REFRESH)
  },
}

// ── Provider ──────────────────────────────────────────────────────────────────
export function AuthProvider({ children }) {
  const [user, setUser]         = useState(null)
  const [isLoading, setLoading] = useState(true)   // true until session restore completes

  // ── Internal: fetch the current user using whatever token Axios will attach ─
  const fetchMe = useCallback(async () => {
    const { data } = await api.get('/api/auth/me/')
    // Confirmed fields from backend: id, username, email, is_staff, is_superuser
    setUser(data)
    return data
  }, [])

  // ── Session restore on mount ──────────────────────────────────────────────
  useEffect(() => {
    const restore = async () => {
      const access  = storage.getAccess()
      const refresh = storage.getRefresh()

      if (!access && !refresh) {
        setLoading(false)
        return
      }

      try {
        // Step 2: try /me/ — the request interceptor in api.js attaches the
        // stored access token automatically.
        await fetchMe()
      } catch (err) {
        // Step 3: access token expired or missing; try refresh.
        if (err?.response?.status === 401 && refresh) {
          try {
            // POST /api/auth/token/refresh/ — confirmed response: { access, refresh }
            const { data } = await api.post('/api/auth/token/refresh/', { refresh })
            storage.set(data.access, data.refresh)
            // Step 4: retry /me/ with the new access token.
            await fetchMe()
          } catch {
            // Step 5: refresh also failed — clear everything.
            storage.clear()
            setUser(null)
          }
        } else {
          storage.clear()
          setUser(null)
        }
      } finally {
        setLoading(false)
      }
    }

    restore()
  }, [fetchMe])

  // ── login ─────────────────────────────────────────────────────────────────
  // Confirmed login response fields: { access, refresh, user: { id, username, email, is_staff } }
  const login = useCallback(async (credentials) => {
    const { data } = await api.post('/api/auth/login/', credentials)
    storage.set(data.access, data.refresh)
    setUser(data.user)
    return data.user
  }, [])

  // ── logout ────────────────────────────────────────────────────────────────
  // Per requirement: attempt blacklist first, but ALWAYS clear local state.
  const logout = useCallback(async () => {
    const access  = storage.getAccess()
    const refresh = storage.getRefresh()

    // Clear local state immediately so the UI responds at once.
    storage.clear()
    setUser(null)

    // Best-effort blacklist — ignore failures (token may already be expired).
    if (access && refresh) {
      try {
        await api.post(
          '/api/auth/logout/',
          { refresh },
          { headers: { Authorization: `Bearer ${access}` } },
        )
      } catch {
        // Intentionally silent — local session is already cleared above.
      }
    }
  }, [])

  const value = { user, isLoading, login, logout, isAuthenticated: !!user }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// ── useAuth convenience hook (also exported from hooks/useAuth.js) ────────────
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
