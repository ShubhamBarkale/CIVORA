import { LayoutDashboard } from 'lucide-react'
import useAuth from '../hooks/useAuth'

/**
 * DashboardPage — the index content of the admin dashboard.
 *
 * Intentionally minimal for Stage 2: welcome message and a placeholder
 * card. Future modules replace or extend this content in Part 3+.
 */
export default function DashboardPage() {
  const { user } = useAuth()

  return (
    <div className="max-w-4xl mx-auto">

      {/* Page header */}
      <div className="mb-6">
        <h2
          className="text-2xl font-bold tracking-tight"
          style={{ color: 'var(--color-primary)' }}
        >
          Welcome, {user?.username}
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
          CIVORA Admin Dashboard
        </p>
      </div>

      {/* Placeholder module area */}
      <div className="card flex flex-col items-center justify-center py-16 text-center">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
          style={{ backgroundColor: 'var(--color-bg)' }}
        >
          <LayoutDashboard size={24} style={{ color: 'var(--color-text-muted)' }} />
        </div>
        <p className="font-medium" style={{ color: 'var(--color-text)' }}>
          No modules yet
        </p>
        <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
          Dashboard modules will be added in Part 3.
        </p>
      </div>

    </div>
  )
}
