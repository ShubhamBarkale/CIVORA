import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Trash2,
  Truck,
  UserCog,
  X,
} from 'lucide-react'
import useAuth from '../hooks/useAuth'

/**
 * DashboardLayout — professional left-sidebar + top-header admin shell.
 *
 * Layout structure:
 *   ┌─────────────┬────────────────────────────────────────┐
 *   │  Sidebar    │  Header (60px, white, sticky)          │
 *   │  250px      ├────────────────────────────────────────┤
 *   │  navy       │  <Outlet />  (page content area)       │
 *   │             │                                        │
 *   │  nav links  │                                        │
 *   │  ─────────  │                                        │
 *   │  username   │                                        │
 *   │  sign out   │                                        │
 *   └─────────────┴────────────────────────────────────────┘
 *
 * Mobile: sidebar slides in from left over a backdrop; closes on nav or backdrop tap.
 * Desktop (≥1024px): sidebar is static in the flex flow.
 *
 * Authentication: logout() from AuthContext blacklists the refresh token and
 * clears local state; we then hard-navigate to /login.
 *
 * Rules preserved:
 *  - AuthProvider, ProtectedRoute, all routes and Outlet are unchanged.
 *  - Only DashboardLayout.jsx and index.css were modified in Stage 4.1.
 */

// ── Page title map — derived from location.pathname ───────────────────────────
// Only implemented pages are listed; fallback is "CIVORA Admin".
const PAGE_TITLES = {
  '/dashboard':              'Dashboard Overview',
  '/dashboard/bins':         'Smart Bins',
  '/dashboard/bins/new':     'Register New Bin',
  '/dashboard/bins/map':     'Bin Map',
  '/dashboard/employees':    'Employees',
  '/dashboard/employees/new':'Register New Employee',
  '/dashboard/vehicles':    'Vehicles',
  '/dashboard/vehicles/new':'Register New Vehicle',
}

function getPageTitle(pathname) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname]
  // /dashboard/bins/:binId/edit  or  /dashboard/bins/:binId
  if (pathname.endsWith('/edit')) return 'Edit Bin'
  if (pathname.startsWith('/dashboard/bins/')) return 'Bin Details'
  // /dashboard/employees/:employeeId/edit  or  /dashboard/employees/:employeeId
  if (pathname.startsWith('/dashboard/employees/')) {
    return pathname.endsWith('/edit') ? 'Edit Employee' : 'Employee Details'
  }
  // /dashboard/vehicles/:registrationNumber/edit  or  /dashboard/vehicles/:registrationNumber
  if (pathname.startsWith('/dashboard/vehicles/')) {
    return pathname.endsWith('/edit') ? 'Edit Vehicle' : 'Vehicle Details'
  }
  return 'CIVORA Admin'
}

// ── Shared sidebar nav-link style ─────────────────────────────────────────────
function SidebarNavLink({ to, end: endProp, icon: Icon, label, onClick }) {
  return (
    <NavLink
      to={to}
      end={endProp}
      onClick={onClick}
      style={({ isActive }) => ({
        display:         'flex',
        alignItems:      'center',
        gap:             '0.625rem',
        padding:         '0.5rem 0.625rem',
        borderRadius:    '4px',
        fontSize:        '0.8125rem',
        fontWeight:      500,
        textDecoration:  'none',
        transition:      'background-color 0.15s, color 0.15s',
        // Active: highlighted background + 3px left accent border
        backgroundColor: isActive ? 'var(--sidebar-active-bg)' : 'transparent',
        color:           isActive ? '#ffffff' : '#cbd5e1',
        borderLeft:      isActive ? '3px solid var(--sidebar-active-border)' : '3px solid transparent',
        paddingLeft:     isActive ? '0.375rem' : '0.625rem',   // compensate for 3px border
      })}
    >
      <Icon size={18} strokeWidth={1.75} style={{ flexShrink: 0 }} />
      <span>{label}</span>
    </NavLink>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function DashboardLayout() {
  const { user, logout }  = useAuth()
  const location          = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Auto-close sidebar on mobile when the route changes
  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname])

  async function handleLogout() {
    await logout()
    window.location.href = '/login'
  }

  const pageTitle = getPageTitle(location.pathname)

  // ── Sidebar inner content (shared between desktop/mobile) ─────────────────
  const sidebarContent = (
    <div
      style={{
        width:           'var(--sidebar-width)',
        backgroundColor: 'var(--sidebar-bg)',
        borderRight:     '1px solid var(--sidebar-border)',
        display:         'flex',
        flexDirection:   'column',
        height:          '100%',
        color:           '#cbd5e1',
      }}
    >
      {/* ── Brand area ──────────────────────────────────────────────────── */}
      <div
        style={{
          height:       '60px',
          padding:      '0 1rem',
          display:      'flex',
          alignItems:   'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--sidebar-border)',
          flexShrink:   0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
          <div
            style={{
              width:          '32px',
              height:         '32px',
              borderRadius:   '6px',
              backgroundColor:'#163859',
              border:         '1.5px solid #60A5FA',
              display:        'flex',
              alignItems:     'center',
              justifyContent: 'center',
              flexShrink:     0,
            }}
            aria-hidden="true"
          >
            <Building2 size={18} color="#60A5FA" strokeWidth={1.75} />
          </div>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: '#ffffff', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              CIVORA
            </div>
            <div style={{ fontSize: '0.625rem', color: '#94a3b8', fontWeight: 500 }}>
              Municipal Admin Portal
            </div>
          </div>
        </div>

        {/* Mobile close button */}
        <button
          onClick={() => setSidebarOpen(false)}
          style={{
            display:         'flex',
            alignItems:      'center',
            justifyContent:  'center',
            padding:         '0.25rem',
            borderRadius:    '4px',
            border:          'none',
            backgroundColor: 'transparent',
            color:           '#94a3b8',
            cursor:          'pointer',
          }}
          aria-label="Close sidebar"
          className="lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      {/* ── Navigation ──────────────────────────────────────────────────── */}
      <nav
        aria-label="Main navigation"
        style={{
          flex:       1,
          overflowY:  'auto',
          padding:    '0.75rem 0.625rem',
          display:    'flex',
          flexDirection: 'column',
          gap:        '0.125rem',
        }}
      >
        {/* Group label */}
        <div
          style={{
            padding:       '0 0.625rem 0.375rem',
            fontSize:      '0.625rem',
            fontWeight:    700,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color:         '#475569',
          }}
        >
          Smart Bins
        </div>

        <SidebarNavLink
          to="/dashboard"
          end                       /* active ONLY on /dashboard index */
          icon={LayoutDashboard}
          label="Dashboard"
          onClick={() => setSidebarOpen(false)}
        />
        <SidebarNavLink
          to="/dashboard/bins"
          /* no end — active on all /dashboard/bins/* subroutes */
          icon={Trash2}
          label="Smart Bins"
          onClick={() => setSidebarOpen(false)}
        />
        <SidebarNavLink
          to="/dashboard/bins/map"
          end                       /* active only on /dashboard/bins/map */
          icon={Map}
          label="Map"
          onClick={() => setSidebarOpen(false)}
        />

        {/* Group label */}
        <div
          style={{
            padding:       '0.875rem 0.625rem 0.375rem',
            fontSize:      '0.625rem',
            fontWeight:    700,
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color:         '#475569',
          }}
        >
          Operations
        </div>

        <SidebarNavLink
          to="/dashboard/employees"
          icon={UserCog}
          label="Employees"
          onClick={() => setSidebarOpen(false)}
        />
        <SidebarNavLink
          to="/dashboard/vehicles"
          icon={Truck}
          label="Vehicles"
          onClick={() => setSidebarOpen(false)}
        />
      </nav>

      {/* ── Sidebar footer — username + sign out ────────────────────────── */}
      <div
        style={{
          borderTop:       '1px solid var(--sidebar-border)',
          padding:         '0.75rem 0.875rem',
          display:         'flex',
          alignItems:      'center',
          justifyContent:  'space-between',
          gap:             '0.5rem',
          flexShrink:      0,
        }}
      >
        {/* Username */}
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize:   '0.75rem',
              fontWeight: 600,
              color:      '#e2e8f0',
              overflow:   'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {user?.username ?? '—'}
          </div>
          <div style={{ fontSize: '0.625rem', color: '#475569', marginTop: '1px' }}>
            Administrator
          </div>
        </div>

        {/* Sign out */}
        <button
          onClick={handleLogout}
          title="Sign out"
          aria-label="Sign out"
          style={{
            display:         'flex',
            alignItems:      'center',
            justifyContent:  'center',
            padding:         '0.375rem',
            borderRadius:    '4px',
            border:          '1px solid var(--sidebar-border)',
            backgroundColor: 'transparent',
            color:           '#94a3b8',
            cursor:          'pointer',
            transition:      'background-color 0.15s, color 0.15s',
            flexShrink:      0,
          }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#1E3A5F'; e.currentTarget.style.color = '#ffffff' }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94a3b8' }}
        >
          <LogOut size={15} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  )

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        display:         'flex',
        height:          '100vh',      /* exact viewport — no growth beyond it */
        overflow:        'hidden',     /* root never scrolls; children scroll */
        backgroundColor: 'var(--color-bg)',
      }}
    >
      {/* ── Desktop sidebar (sticky, full viewport height) ─────────────── */}
      <div
        className="hidden lg:flex"
        style={{
          width:     'var(--sidebar-width)',
          flexShrink: 0,
          height:    '100vh',
          position:  'sticky',
          top:       0,
          overflowY: 'auto',          /* sidebar scrolls internally if nav grows */
        }}
      >
        {sidebarContent}
      </div>

      {/* ── Mobile sidebar (fixed overlay) ─────────────────────────────── */}
      {/* Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden"
          style={{
            position:        'fixed',
            inset:           0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            zIndex:          40,
          }}
          aria-hidden="true"
        />
      )}
      {/* Slide-in panel */}
      <div
        className="lg:hidden"
        style={{
          position:   'fixed',
          top:        0,
          left:       0,
          bottom:     0,
          zIndex:     50,
          width:      'var(--sidebar-width)',
          transform:  sidebarOpen ? 'translateX(0)' : 'translateX(-100%)',
          transition: 'transform 0.2s ease',
        }}
      >
        {sidebarContent}
      </div>

      {/* ── Main workspace (header + content) ───────────────────────────── */}
      <div
        style={{
          flex:          1,
          display:       'flex',
          flexDirection: 'column',
          minWidth:      0,          /* prevents flex overflow on narrow screens */
          height:        '100vh',    /* exact viewport height — this column scrolls */
          overflowY:     'auto',     /* THIS is the scrolling ancestor for sticky header */
        }}
      >
        {/* ── Top header ────────────────────────────────────────────────── */}
        <header
          style={{
            height:          '60px',
            backgroundColor: 'var(--color-surface)',
            borderBottom:    '1px solid var(--color-border)',
            padding:         '0 1rem 0 1.25rem',
            display:         'flex',
            alignItems:      'center',
            justifyContent:  'space-between',
            position:        'sticky',
            top:             0,       /* sticks to top of this scrolling column */
            zIndex:          20,
            flexShrink:      0,
            boxShadow:       '0 1px 3px rgba(0,0,0,0.06)',
          }}
        >
          {/* Left: mobile hamburger + page title */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
            {/* Hamburger — mobile only */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden"
              style={{
                display:         'flex',
                alignItems:      'center',
                justifyContent:  'center',
                padding:         '0.375rem',
                borderRadius:    '4px',
                border:          '1px solid var(--color-border)',
                backgroundColor: 'transparent',
                color:           'var(--color-text-muted)',
                cursor:          'pointer',
                flexShrink:      0,
              }}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>

            {/* Page title */}
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize:     '0.6875rem',
                  fontWeight:   500,
                  color:        'var(--color-text-muted)',
                  marginBottom: '1px',
                }}
              >
                CIVORA Admin
              </div>
              <h1
                style={{
                  fontSize:    '1rem',
                  fontWeight:  700,
                  color:       'var(--color-text)',
                  margin:      0,
                  lineHeight:  1.2,
                  overflow:    'hidden',
                  textOverflow:'ellipsis',
                  whiteSpace:  'nowrap',
                }}
              >
                {pageTitle}
              </h1>
            </div>
          </div>

          {/* Right: username display only (sign-out is in sidebar footer) */}
          {user && (
            <div
              style={{
                display:    'flex',
                alignItems: 'center',
                gap:        '0.5rem',
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width:          '30px',
                  height:         '30px',
                  borderRadius:   '4px',
                  backgroundColor:'var(--color-primary)',
                  color:          '#ffffff',
                  fontWeight:     700,
                  fontSize:       '0.6875rem',
                  display:        'flex',
                  alignItems:     'center',
                  justifyContent: 'center',
                  flexShrink:     0,
                  textTransform:  'uppercase',
                }}
                aria-hidden="true"
              >
                {user.username?.slice(0, 2) ?? '??'}
              </div>
              <span
                className="hidden sm:block"
                style={{
                  fontSize:   '0.8125rem',
                  fontWeight: 600,
                  color:      'var(--color-text)',
                }}
              >
                {user.username}
              </span>
            </div>
          )}
        </header>

        {/* ── Page content ──────────────────────────────────────────────── */}
        <main
          style={{
            flex:    1,
            padding: '1.25rem',
          }}
          className="lg:p-6"
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}
