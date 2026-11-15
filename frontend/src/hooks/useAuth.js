/**
 * useAuth — convenience hook for consuming AuthContext.
 *
 * Usage:
 *   const { user, isAuthenticated, isLoading, login, logout } = useAuth()
 *
 * The implementation lives in AuthContext.jsx; this re-export keeps the
 * import path short for components that don't need the full context object.
 */
export { useAuth as default } from '../context/AuthContext'
