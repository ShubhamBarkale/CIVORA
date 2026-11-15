import { Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

/**
 * ProtectedRoute — renders child routes only for authenticated admin users.
 *
 * While session restoration is in progress (isLoading=true), renders nothing
 * so the app never flashes a redirect to /login before the check completes.
 *
 * Usage in AppRouter:
 *   <Route element={<ProtectedRoute />}>
 *     <Route path="/dashboard" element={<DashboardLayout />}>
 *       ...
 *     </Route>
 *   </Route>
 */
export default function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  // Block rendering until the session-restore sequence finishes.
  if (isLoading) return null

  if (!isAuthenticated) {
    // Preserve the intended destination so LoginPage can redirect back after login.
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  }

  return <Outlet />
}
