import axios from 'axios'

/**
 * Centralised Axios instance for all CIVORA API calls.
 * Base URL is read from the environment variable VITE_API_BASE_URL.
 * Set it in frontend/.env — it is never hardcoded here.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // shortcut: fixed timeout, make per-request in Part 2+ for slow endpoints (upload, reports)
})

export default api
