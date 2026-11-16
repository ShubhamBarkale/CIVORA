import { NavLink, Outlet } from 'react-router-dom'
import { Building2, LogOut, Map, Trash2 } from 'lucide-react'
import useAuth from '../hooks/useAuth'

/**
 * DashboardLayout — the persistent admin shell.
 *
 * Renders a top navbar and an <Outlet /> for page content.
 * Future modules plug in as nested routes under /dashboard without touching
 * this layout.
 *
 * Structure:
 *   ┌──────────────────────────────────────────────────────┐
 *   │  CIVORA [nav — empty for now]    username  Sign out  │  ← navbar
 *   ├──────────────────────────────────────────────────────┤
 *   │  <Outlet />                                          │  ← page content
 *   └──────────────────────────────────────────────────────┘
 */
export default function DashboardLayout() {
  const { user, logout } = useAuth()

  async function handleLogout() {
    await logout()
    // AuthContext clears state; AppRouter's root redirect sends the user to /login.
    // window.location.href is intentionally not used here — React Router handles
    // the redirect through the ProtectedRoute → Navigate chain.
    window.location.href = '/login'
  }

  return (
    <div className="flex flex-col min-h-screen" style={{ backgroundColor: 'var(--color-bg)' }}>

      {/* ── Navbar ───────────────────────────────────────────────────────── */}
      <header
        className="flex items-center justify-between px-6 py-3 shadow-sm"
        style={{
          backgroundColor: 'var(--color-primary)',
          color: '#ffffff',
          minHeight: '56px',
        }}
      >
        {/* Brand */}
        <div className="flex items-center gap-2">
          <Building2 size={22} strokeWidth={1.75} />
          <span className="font-bold tracking-tight text-base">CIVORA</span>
          <span
            className="text-xs ml-2 px-2 py-0.5 rounded-full"
            style={{ backgroundColor: 'rgba(255,255,255,0.15)', fontSize: '0.7rem' }}
          >
            Admin
          </span>
        </div>

        {/* Navigation — module links */}
        <nav className="hidden md:flex items-center gap-1 text-sm" aria-label="Main navigation">
          <NavLink
            to="/dashboard/bins"
            end={false}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md hover:bg-white/10 transition-colors"
            style={({ isActive }) => ({
              color:           '#ffffff',
              textDecoration:  'none',
              backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : undefined,
            })}
          >
            <Trash2 size={14} />
            Smart Bins
          </NavLink>
          <NavLink
            to="/dashboard/bins/map"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md hover:bg-white/10 transition-colors"
            style={({ isActive }) => ({
              color:           '#ffffff',
              textDecoration:  'none',
              backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : undefined,
            })}
          >
            <Map size={14} />
            Map
          </NavLink>
        </nav>

        {/* User info + sign out */}
        <div className="flex items-center gap-4">
          {user && (
            <span className="text-sm" style={{ opacity: 0.85 }}>
              {user.username}
            </span>
          )}
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-md transition-colors"
            style={{
              backgroundColor: 'rgba(255,255,255,0.1)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: '#ffffff',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.2)')}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)')}
            aria-label="Sign out"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      </header>

      {/* ── Page content ─────────────────────────────────────────────────── */}
      <main className="flex-1 p-6">
        <Outlet />
      </main>
    </div>
  )
}
