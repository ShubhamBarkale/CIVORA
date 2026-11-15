/**
 * Centralised Axios instance for all CIVORA API calls.
 *
 * Token storage: localStorage (keys: civora_access, civora_refresh).
 *   SECURITY NOTE: localStorage tokens are readable by any JS on this origin
 *   and are therefore vulnerable to XSS. For a production deployment, replace
 *   with HttpOnly cookies (set by the backend on login, read automatically by
 *   the browser, invisible to JS). This is acceptable for an academic prototype.
 *
 * Interceptors added here:
 *   Request  — attaches "Authorization: Bearer <access>" to every request.
 *   Response — on 401, attempts one silent token refresh, then retries the
 *              original request. Concurrent 401s are queued so only one
 *              refresh request is ever sent at a time. If the refresh itself
 *              fails, all queued requests are rejected and the browser is
 *              redirected to /login (tokens cleared first).
 */

import axios from 'axios'

const KEY_ACCESS  = 'civora_access'
const KEY_REFRESH = 'civora_refresh'

// ── Axios instance ────────────────────────────────────────────────────────────
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000, // shortcut: fixed timeout, make per-request in Part 2+ for slow endpoints (upload, reports)
})

// ── Refresh-queue state ───────────────────────────────────────────────────────
// Shared across all interceptor invocations for this Axios instance.
let isRefreshing = false
let failedQueue  = []  // [{ resolve, reject }]

function processQueue(error, token = null) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error)
    else       resolve(token)
  })
  failedQueue = []
}

// ── Request interceptor — attach Bearer token ─────────────────────────────────
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(KEY_ACCESS)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error),
)

// ── Response interceptor — handle 401, queue concurrent requests ──────────────
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config

    // Only intercept 401s. Pass everything else straight through.
    if (error.response?.status !== 401) return Promise.reject(error)

    // Avoid retrying the refresh endpoint itself or requests already retried.
    if (original._retry) return Promise.reject(error)

    // If a refresh is already in flight, queue this request until it resolves.
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject })
      }).then((newToken) => {
        original.headers.Authorization = `Bearer ${newToken}`
        return api(original)
      })
    }

    // Mark this request as retried and start the refresh.
    original._retry  = true
    isRefreshing     = true

    const refreshToken = localStorage.getItem(KEY_REFRESH)

    if (!refreshToken) {
      // No refresh token stored — clear and redirect to login.
      localStorage.removeItem(KEY_ACCESS)
      localStorage.removeItem(KEY_REFRESH)
      isRefreshing = false
      processQueue(error, null)
      window.location.href = '/login'
      return Promise.reject(error)
    }

    try {
      // POST /api/auth/token/refresh/ — confirmed response: { access, refresh }
      // Bypass the interceptor by calling axios directly so we don't trigger
      // another 401-intercept cycle on this request.
      const { data } = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/api/auth/token/refresh/`,
        { refresh: refreshToken },
        { headers: { 'Content-Type': 'application/json' } },
      )

      localStorage.setItem(KEY_ACCESS,  data.access)
      localStorage.setItem(KEY_REFRESH, data.refresh)

      // Flush the queue with the new access token.
      processQueue(null, data.access)

      // Retry the original request with the new token.
      original.headers.Authorization = `Bearer ${data.access}`
      return api(original)
    } catch (refreshError) {
      // Refresh failed — clear session and send all queued requests to rejection.
      localStorage.removeItem(KEY_ACCESS)
      localStorage.removeItem(KEY_REFRESH)
      processQueue(refreshError, null)
      window.location.href = '/login'
      return Promise.reject(refreshError)
    } finally {
      isRefreshing = false
    }
  },
)

export default api
