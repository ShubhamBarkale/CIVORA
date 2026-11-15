import { Navigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

/**
 * RootRedirect — handles the / route.
 *
 * While session restore is in progress: renders nothing (avoids flicker).
 * Once resolved:
 *   authenticated   → /dashboard
 *   unauthenticated → /login
 */
export default function RootRedirect() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) return null

  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />
}
