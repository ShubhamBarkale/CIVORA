import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { AuthProvider } from '../context/AuthContext'
import ProtectedRoute   from '../components/ProtectedRoute'
import DashboardLayout  from '../layouts/DashboardLayout'
import DashboardPage    from '../pages/DashboardPage'
import LoginPage        from '../pages/LoginPage'
import StatusPage       from '../pages/StatusPage'
import RootRedirect     from './RootRedirect'

/**
 * AppRouter — single source of truth for all routes.
 *
 * AuthProvider is placed here, wrapping BrowserRouter's children, so it is
 * mounted exactly once and all routes have access to auth context.
 *
 * Route map:
 *   /             RootRedirect  → /dashboard (authed) or /login (anon)
 *   /login        LoginPage     — public; redirects away if already authed
 *   /status       StatusPage    — public Phase 1 diagnostic page
 *   /dashboard    ProtectedRoute → DashboardLayout → DashboardPage
 */
export default function AppRouter() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Root redirect — depends on auth state */}
          <Route path="/" element={<RootRedirect />} />

          {/* Public routes */}
          <Route path="/login"  element={<LoginPage />} />
          <Route path="/status" element={<StatusPage />} />

          {/* Protected routes — ProtectedRoute checks auth before rendering */}
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<DashboardPage />} />
            </Route>
          </Route>

          {/* Fallback — unknown paths go to root redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
