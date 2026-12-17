import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, Trash2 } from 'lucide-react'

import { getBins, getBinsSummary } from '../services/binsApi'
import useAuth from '../hooks/useAuth'
import { STATUS_COLORS } from '../utils/statusColors'
import { formatDate } from '../utils/formatDate'
import BinStatusBadge from '../components/bins/BinStatusBadge'
import FillLevelBar   from '../components/bins/FillLevelBar'
import BinsMiniMap    from '../components/bins/BinsMiniMap'

/**
 * DashboardPage — Stage 4.2 overview.
 *
 * KPI cards: GET /api/bins/summary/ — every number is a database aggregate;
 * nothing is hardcoded or derived client-side.
 *
 * Priority Bins table: GET /api/bins/?status=critical and ?status=high — the
 * same endpoints as the Smart Bins list, so status values and fill levels come
 * from the backend's own computation and can never disagree with it. The table
 * is fetched only when the summary says critical+high > 0, so a healthy
 * network costs zero extra requests. Demo bins keep their DEMO pill so seeded
 * readings are never mistaken for live sensor data.
 */

// Status cards. 'to' targets the existing list route with its ?status= filter.
const STATUS_CARDS = [
  { key: 'normal',   label: 'Normal',   to: '/dashboard/bins?status=normal'   },
  { key: 'high',     label: 'High',     to: '/dashboard/bins?status=high'     },
  { key: 'critical', label: 'Critical', to: '/dashboard/bins?status=critical' },
  { key: 'offline',  label: 'Offline',  to: '/dashboard/bins?status=offline'  },
  { key: 'inactive', label: 'Inactive', to: '/dashboard/bins?status=inactive' },
]

// Priority table sizing. shortcut: list pages cap at 20 rows unordered by fill,
// so a status with >20 bins may hide its true top-fill rows here — upgrade with
// an ordering parameter on the bins API when the fleet grows past that.
const MAX_PRIORITY_ROWS = 5

export default function DashboardPage() {
  const { user } = useAuth()

  // ── Summary (KPI cards) ────────────────────────────────────────────────────
  const [summary,    setSummary]    = useState(null)
  const [loading,     setLoading]    = useState(true)
  const [error,       setError]     = useState('')
  const [retryCount, setRetryCount] = useState(0)

  // ── Priority table (critical + high bins) ─────────────────────────────────
  const [priorityRows,   setPriorityRows]   = useState([])
  const [tableLoading,  setTableLoading]   = useState(false)
  const [tableError,    setTableError]     = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    getBinsSummary()
      .then(({ data }) => {
        if (!cancelled) setSummary(data)
      })
      .catch(err => {
        if (!cancelled) {
          setError(err?.response?.data?.detail ?? 'Failed to load dashboard statistics.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [retryCount])

  useEffect(() => {
    // Wait for the summary — it decides whether the table is worth fetching.
    if (!summary) return

    const priorityCount = (summary.critical ?? 0) + (summary.high ?? 0)
    if (priorityCount === 0) {
      setPriorityRows([])
      setTableLoading(false)
      setTableError('')
      return
    }

    let cancelled = false
    setTableLoading(true)
    setTableError('')

    Promise.all([
      getBins({ status: 'critical', page: 1 }),
      getBins({ status: 'high',     page: 1 }),
    ])
      .then(([crit, high] ) => {
        if (!cancelled) {
          setPriorityRows([...crit.data.results, ...high.data.results])
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTableError('Failed to load priority bins. Please try again.')
        }
      })
      .finally(() => {
        if (!cancelled) setTableLoading(false)
      })

    return () => { cancelled = true }
  }, [summary, retryCount])

  // Critical before high, then higher fill percentage first.
  // Bins without a reading never reach these statuses, but null sorts last
  // defensively anyway.
  const priorityBins = useMemo(() => {
    const rank = { critical: 0, high: 1 }
    return [...priorityRows].sort((a, b) => {
      const ra = rank[a.status] ?? 9
      const rb = rank[b.status] ?? 9
      if (ra !== rb) return ra - rb
      return (b.fill_percentage ?? -1) - (a.fill_percentage ?? -1)
    })
  }, [priorityRows])

  const visiblePriorityBins = priorityBins.slice(0, MAX_PRIORITY_ROWS)

  // Defensive: any bucket absent from the response renders as 0, never NaN.
  const valueOf = (key) => summary?.[key] ?? 0

  // Cell padding shared by every priority table cell.
  const cell = { padding: '0.75rem 1rem' }

  return (
    <div className="max-w-5xl mx-auto">

      {/* Page header */}
      <div className="mb-6">
        <h2
          className="text-2xl font-bold tracking-tight"
          style={{ color: 'var(--color-primary)' }}
        >
          Welcome, {user?.username}
        </h2>
        <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
          Live overview of the bin network
        </p>
      </div>

      {/* Error banner + retry */}
      {error && (
        <div
          className="text-sm rounded-md px-3 py-2 mb-4"
          style={{
            backgroundColor: '#fef2f2',
            color:           'var(--color-error)',
            border:          '1px solid #fecaca',
          }}
          role="alert"
        >
          <div className="flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              onClick={() => setRetryCount(c => c + 1)}
              className="flex items-center gap-1 text-sm font-medium shrink-0"
              style={{ color: 'var(--color-error)', background: 'none', border: 'none', cursor: 'pointer' }}
            >
              <RefreshCw size={13} />
              Retry
            </button>
          </div>
        </div>
      )}

      {loading ? (
        // Loading skeleton — same pulse pattern as BinsListPage
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="card animate-pulse" style={{ minHeight: '110px' }} />
          ))}
        </div>
      ) : !summary || summary.total === 0 ? (
        // Empty state — endpoint reachable but no bins registered yet
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
            style={{ backgroundColor: 'var(--color-bg)' }}
          >
            <Trash2 size={24} style={{ color: 'var(--color-text-muted)' }} />
          </div>
          <p className="font-medium" style={{ color: 'var(--color-text)' }}>
            No bins registered yet
          </p>
          <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
            Dashboard statistics appear once bins are registered.
          </p>
          <Link
            to="/dashboard/bins/new"
            className="text-sm mt-3"
            style={{ color: 'var(--color-secondary)' }}
          >
            Register your first bin →
          </Link>
        </div>
      ) : (
        <>
          {/* ── KPI cards ─────────────────────────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">

            {/* Total Bins — primary card, links to the unfiltered list */}
            <Link
              to="/dashboard/bins"
              className="card block"
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <p
                className="text-xs font-semibold uppercase tracking-wide"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Total Bins
              </p>
              <p
                className="text-3xl font-bold mt-2"
                style={{ color: 'var(--color-primary)' }}
              >
                {valueOf('total')}
              </p>
              <div
                className="mt-3 rounded-full"
                style={{ height: '4px', backgroundColor: 'var(--color-primary)', width: '40%' }}
                aria-hidden="true"
              />
            </Link>

            {/* Status cards — accent colour from STATUS_COLORS, filtered deep-link */}
            {STATUS_CARDS.map(({ key, label, to }) => (
              <Link
                key={key}
                to={to}
                className="card block"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                <p
                  className="text-xs font-semibold uppercase tracking-wide"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {label}
                </p>
                <p
                  className="text-3xl font-bold mt-2"
                  style={{ color: 'var(--color-text)' }}
                >
                  {valueOf(key)}
                </p>
                <div
                  className="mt-3 rounded-full"
                  style={{ height: '4px', backgroundColor: STATUS_COLORS[key], width: '40%' }}
                  aria-hidden="true"
                />
              </Link>
            ))}

          </div>

          {/* ── Priority Bins table ───────────────────────────────────────── */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3
                  className="text-lg font-bold"
                  style={{ color: 'var(--color-primary)' }}
                >
                  Priority Bins
                </h3>
                <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
                  Critical and high-fill bins needing attention first
                </p>
              </div>
              <div className="flex gap-4 text-sm shrink-0">
                <Link
                  to="/dashboard/bins?status=critical"
                  style={{ color: 'var(--color-secondary)', fontWeight: 500 }}
                >
                  All critical
                </Link>
                <Link
                  to="/dashboard/bins?status=high"
                  style={{ color: 'var(--color-secondary)', fontWeight: 500 }}
                >
                  All high
                </Link>
              </div>
            </div>

            {/* Table-level error banner + retry */}
            {tableError && (
              <div
                className="text-sm rounded-md px-3 py-2 mb-4"
                style={{
                  backgroundColor: '#fef2f2',
                  color:           'var(--color-error)',
                  border:          '1px solid #fecaca',
                }}
                role="alert"
              >
                <div className="flex items-center justify-between gap-3">
                  <span>{tableError}</span>
                  <button
                    onClick={() => setRetryCount(c => c + 1)}
                    className="flex items-center gap-1 text-sm font-medium shrink-0"
                    style={{ color: 'var(--color-error)', background: 'none', border: 'none', cursor: 'pointer' }}
                  >
                    <RefreshCw size={13} />
                    Retry
                  </button>
                </div>
              </div>
            )}

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              {tableLoading ? (
                // Skeleton — pulse rows matching the table's shape
                <div>
                  {[1, 2, 3].map(i => (
                    <div
                      key={i}
                      className="animate-pulse"
                      style={{
                        height:          '52px',
                        margin:          '0.75rem 1rem',
                        borderRadius:    'var(--radius-md)',
                        backgroundColor: 'var(--color-bg)',
                      }}
                    />
                  ))}
                </div>
              ) : visiblePriorityBins.length === 0 ? (
                // Empty state — no critical or high bins right now
                <div
                  className="flex flex-col items-center justify-center py-12 text-center"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  <p className="font-medium text-sm">
                    No critical or high-fill bins currently require priority attention.
                  </p>
                  <p className="text-sm mt-1">
                    Offline and inactive bins are monitored separately.
                  </p>
                </div>
              ) : (
                // Horizontal scroll container keeps the 7-column table usable
                // on narrow screens without squeezing cells to unreadable widths.
                <div style={{ overflowX: 'auto' }}>
                  <table
                    style={{ width: '100%', minWidth: '760px', borderCollapse: 'collapse', fontSize: '0.875rem' }}
                  >
                    <thead>
                      <tr
                        style={{
                          borderBottom:    '1px solid var(--color-border)',
                          backgroundColor: 'var(--color-bg)',
                        }}
                      >
                        {['Bin ID', 'Name', 'Ward', 'Fill Level', 'Status', 'Last Reading', 'Action'].map(h => (
                          <th
                            key={h}
                            style={{
                              padding:       '0.75rem 1rem',
                              textAlign:    'left',
                              fontWeight:   600,
                              color:        'var(--color-text-muted)',
                              fontSize:     '0.75rem',
                              textTransform:'uppercase',
                              letterSpacing:'0.05em',
                              whiteSpace:   'nowrap',
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visiblePriorityBins.map((bin, idx) => (
                        <tr
                          key={bin.bin_id}
                          style={{ borderBottom: idx < visiblePriorityBins.length - 1 ? '1px solid var(--color-border)' : 'none' }}
                        >
                          <td style={{ ...cell, fontWeight: 600, color: 'var(--color-primary)' }}>
                            {bin.bin_id}
                            {bin.is_demo && (
                              <span style={{
                                backgroundColor: '#fef3c7',
                                color:           '#92400e',
                                fontSize:        '0.65rem',
                                fontWeight:      700,
                                padding:         '1px 6px',
                                borderRadius:    '999px',
                                marginLeft:      '0.5rem',
                                verticalAlign:   'middle',
                              }}>
                                DEMO
                              </span>
                            )}
                          </td>
                          <td style={{ ...cell, color: 'var(--color-text)' }}>
                            {bin.name ?? '—'}
                          </td>
                          <td style={{ ...cell, color: 'var(--color-text-muted)' }}>
                            {bin.ward || '—'}
                          </td>
                          <td style={{ ...cell, minWidth: '140px' }}>
                            <FillLevelBar percentage={bin.fill_percentage} status={bin.status} />
                          </td>
                          <td style={cell}>
                            <BinStatusBadge status={bin.status} />
                          </td>
                          <td style={{ ...cell, color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                            {formatDate(bin.last_reading_at)}
                          </td>
                          <td style={cell}>
                            <Link
                              to={`/dashboard/bins/${bin.bin_id}`}
                              style={{ color: 'var(--color-secondary)', fontSize: '0.875rem', fontWeight: 500 }}
                            >
                              View Details
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {priorityBins.length > MAX_PRIORITY_ROWS && (
              <p className="text-sm mt-3" style={{ color: 'var(--color-text-muted)' }}>
                Showing top {MAX_PRIORITY_ROWS} of {priorityBins.length} priority bins —{' '}
                <Link
                  to="/dashboard/bins?status=critical"
                  style={{ color: 'var(--color-secondary)' }}
                >
                  view the complete list
                </Link>
                .
              </p>
            )}
          </div>

          {/* ── Mini-map ───────────────────────────────────────────────────── */}
          <BinsMiniMap />
        </>
      )}

    </div>
  )
}
