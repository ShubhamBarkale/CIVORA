import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { AuthProvider } from '../context/AuthContext'
import ProtectedRoute   from '../components/ProtectedRoute'
import DashboardLayout  from '../layouts/DashboardLayout'
import DashboardPage    from '../pages/DashboardPage'
import LoginPage        from '../pages/LoginPage'
import StatusPage       from '../pages/StatusPage'
import RootRedirect     from './RootRedirect'
import BinsListPage     from '../pages/bins/BinsListPage'
import BinFormPage      from '../pages/bins/BinFormPage'
import BinDetailPage    from '../pages/bins/BinDetailPage'
import BinsMapPage      from '../pages/bins/BinsMapPage'
import EmployeesListPage   from '../pages/employees/EmployeesListPage'
import EmployeeFormPage    from '../pages/employees/EmployeeFormPage'
import EmployeeDetailPage  from '../pages/employees/EmployeeDetailPage'
import VehiclesListPage   from '../pages/vehicles/VehiclesListPage'
import VehicleFormPage    from '../pages/vehicles/VehicleFormPage'
import VehicleDetailPage  from '../pages/vehicles/VehicleDetailPage'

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
              {/* Smart Bin Management — Stage 3.2 */}
              <Route path="bins"             element={<BinsListPage />} />
              <Route path="bins/new"         element={<BinFormPage />} />
              <Route path="bins/map"         element={<BinsMapPage />} />
              <Route path="bins/:binId"      element={<BinDetailPage />} />
              <Route path="bins/:binId/edit" element={<BinFormPage />} />
              {/* Employee Management — Part 4.1 */}
              <Route path="employees"                   element={<EmployeesListPage />} />
              <Route path="employees/new"               element={<EmployeeFormPage />} />
              <Route path="employees/:employeeId"       element={<EmployeeDetailPage />} />
              <Route path="employees/:employeeId/edit"  element={<EmployeeFormPage />} />
              {/* Vehicle Management — Part 4.2 */}
              <Route path="vehicles"                             element={<VehiclesListPage />} />
              <Route path="vehicles/new"                         element={<VehicleFormPage />} />
              <Route path="vehicles/:registrationNumber"         element={<VehicleDetailPage />} />
              <Route path="vehicles/:registrationNumber/edit"    element={<VehicleFormPage />} />
            </Route>
          </Route>

          {/* Fallback — unknown paths go to root redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
