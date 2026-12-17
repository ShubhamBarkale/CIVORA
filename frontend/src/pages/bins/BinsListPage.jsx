import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Plus, Search, X } from 'lucide-react'

import { getBins, getWards } from '../../services/binsApi'
import BinStatusBadge    from '../../components/bins/BinStatusBadge'
import FillLevelBar      from '../../components/bins/FillLevelBar'
import Pagination        from '../../components/bins/Pagination'

/**
 * BinsListPage — paginated, filterable table of all registered bins.
 *
 * URL search parameters are the single source of truth for all filter and
 * page state. This means:
 *   - Browser Back/Forward restores the exact list view automatically.
 *   - Bookmarks work.
 *   - Navigating to a bin and returning preserves the list position.
 *
 * rawSearch is local input state only. It is debounced (300 ms) before being
 * written to the URL. The fetch effect reads from the URL, never from rawSearch,
 * so Back/Forward always produces a correct fetch.
 */

const BIN_TYPES = [
  { value: 'general',   label: 'General'   },
  { value: 'recycling', label: 'Recycling' },
  { value: 'organic',   label: 'Organic'   },
  { value: 'hazardous', label: 'Hazardous' },
]

const STATUS_OPTIONS = [
  { value: 'normal',   label: 'Normal'   },
  { value: 'high',     label: 'High'     },
  { value: 'critical', label: 'Critical' },
  { value: 'offline',  label: 'Offline'  },
  { value: 'inactive', label: 'Inactive' },
]

export default function BinsListPage() {
  const location                        = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  // ── URL-derived values (source of truth for fetching) ─────────────────────
  const urlSearch    = searchParams.get('search')   || ''
  const ward         = searchParams.get('ward')     || ''
  const binType      = searchParams.get('bin_type') || ''
  const statusFilter = searchParams.get('status')   || ''
  const page         = parseInt(searchParams.get('page') || '1', 10)

  // ── Local input state (drives the search <input> only) ────────────────────
  const [rawSearch, setRawSearch] = useState(urlSearch)

  // ── List data ─────────────────────────────────────────────────────────────
  const [bins,    setBins]    = useState([])
  const [count,   setCount]   = useState(0)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState('')

  // ── Ward dropdown state ───────────────────────────────────────────────────
  // wardOptions: sorted, deduplicated list from GET /api/bins/wards/
  // wardsLoading: true until the wards fetch resolves (success or failure)
  const [wardOptions,  setWardOptions]  = useState([])
  const [wardsLoading, setWardsLoading] = useState(true)

  // ── Sync rawSearch input when URL changes via Back/Forward ────────────────
  // Safe: when the user typed, debounce sets the URL to rawSearch's value,
  // then this effect fires and sets rawSearch to that same value → no-op.
  useEffect(() => {
    setRawSearch(urlSearch)
  }, [urlSearch])

  // ── Fetch ward options once on mount ──────────────────────────────────────
  // Fetched once — wards change only when bins are added/edited, not in
  // real time, so a single mount-time fetch is correct here.
  // On failure wardOptions stays [] → the dropdown shows "All Wards" only,
  // which is non-critical and does not display an error to the user.
  useEffect(() => {
    getWards()
      .then(({ data }) => setWardOptions(data))
      .catch(() => setWardOptions([]))
      .finally(() => setWardsLoading(false))
  }, [])

  // ── Debounce: push rawSearch → URL after 300 ms ───────────────────────────
  useEffect(() => {
    const id = setTimeout(() => {
      setSearchParams(prev => {
        const next = new URLSearchParams(prev)
        if (rawSearch) next.set('search', rawSearch)
        else           next.delete('search')
        next.set('page', '1')
        return next
      }, { replace: true })
    }, 300)
    return () => clearTimeout(id)
  }, [rawSearch, setSearchParams])

  // ── Fetch: triggered only by URL-derived values ───────────────────────────
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    getBins({ search: urlSearch, ward, bin_type: binType, status: statusFilter, page })
      .then(({ data }) => {
        if (!cancelled) {
          setBins(data.results)
          setCount(data.count)
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(err?.response?.data?.detail ?? 'Failed to load bins. Please try again.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [urlSearch, ward, binType, statusFilter, page])

  // ── Filter change helpers — reset page to 1 in one setSearchParams call ──
  function setParam(key, value) {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else       next.delete(key)
      next.set('page', '1')
      return next
    })
  }

  function handlePageChange(newPage) {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      next.set('page', String(newPage))
      return next
    })
  }

  function clearFilters() {
    setRawSearch('')
    setSearchParams({})
  }

  const hasActiveFilters = urlSearch || ward || binType || statusFilter

  // ── Origin for navigation state (preserves list URL for back navigation) ─
  const listOrigin = location.pathname + location.search

  // ── Input style (reuses LoginPage pattern) ────────────────────────────────
  const inputStyle = {
    border:          '1px solid var(--color-border)',
    backgroundColor: 'var(--color-surface)',
    color:           'var(--color-text)',
    borderRadius:    'var(--radius-md)',
    padding:         '0.375rem 0.75rem',
    fontSize:        '0.875rem',
    outline:         'none',
  }

  const selectStyle = { ...inputStyle, cursor: 'pointer' }

  return (
    <div>
      {/* ── Page header ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2
            className="text-2xl font-bold tracking-tight"
            style={{ color: 'var(--color-primary)' }}
          >
            Smart Bins
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
            {count > 0 ? `${count} bin${count !== 1 ? 's' : ''} registered` : 'No bins registered yet'}
          </p>
        </div>
        <Link
          to="/dashboard/bins/new"
          state={{ from: listOrigin }}
          className="btn-primary"
        >
          <Plus size={15} />
          Register Bin
        </Link>
      </div>

      {/* ── Error banner ────────────────────────────────────────────────── */}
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
          {error}
        </div>
      )}

      {/* ── Filter row ──────────────────────────────────────────────────── */}
      <div className="card mb-4">
        <div className="flex flex-wrap gap-3 items-center">
          {/* Search */}
          <div className="relative flex-1" style={{ minWidth: '200px' }}>
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--color-text-muted)' }}
            />
            <input
              type="text"
              placeholder="Search by ID, name or ward…"
              value={rawSearch}
              onChange={e => setRawSearch(e.target.value)}
              style={{ ...inputStyle, paddingLeft: '2rem', width: '100%' }}
              onFocus={e => (e.target.style.borderColor = 'var(--color-secondary)')}
              onBlur={e  => (e.target.style.borderColor = 'var(--color-border)')}
              aria-label="Search bins"
            />
          </div>

          {/* Ward */}
          {/* Dropdown populated from GET /api/bins/wards/ (case-insensitive dedup).
              Falls back to "All Wards" only when wardOptions is empty (wards fetch
              failed or no bins exist). An unknown ?ward= value already in the URL
              is preserved as an extra option so the active filter stays visible. */}
          <select
            value={ward}
            onChange={e => setParam('ward', e.target.value)}
            disabled={wardsLoading}
            style={{ ...selectStyle, minWidth: '130px', opacity: wardsLoading ? 0.6 : 1 }}
            aria-label="Filter by ward"
          >
            <option value="">All Wards</option>
            {/* If the URL already contains a ward value that isn't in the fetched
                list (edge case: stale bookmark), surface it so the user sees their
                current filter and can clear it rather than having a silent mismatch. */}
            {ward && !wardOptions.includes(ward) && (
              <option value={ward}>{ward}</option>
            )}
            {wardOptions.map(w => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>

          {/* Type */}
          <select
            value={binType}
            onChange={e => setParam('bin_type', e.target.value)}
            style={selectStyle}
            aria-label="Filter by type"
          >
            <option value="">All types</option>
            {BIN_TYPES.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>

          {/* Status */}
          <select
            value={statusFilter}
            onChange={e => setParam('status', e.target.value)}
            style={selectStyle}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map(s => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>

          {/* Clear */}
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1 text-sm"
              style={{ color: 'var(--color-text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}
              aria-label="Clear all filters"
            >
              <X size={14} />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Table ───────────────────────────────────────────────────────── */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          // Loading skeleton
          <div>
            {[1, 2, 3].map(i => (
              <div
                key={i}
                className="animate-pulse"
                style={{
                  height:          '52px',
                  margin:          '0.75rem 1.5rem',
                  borderRadius:    'var(--radius-md)',
                  backgroundColor: 'var(--color-bg)',
                }}
              />
            ))}
          </div>
        ) : bins.length === 0 ? (
          // Empty state
          <div
            className="flex flex-col items-center justify-center py-16 text-center"
            style={{ color: 'var(--color-text-muted)' }}
          >
            <p className="font-medium text-sm">
              {hasActiveFilters ? 'No bins match the current filters.' : 'No bins registered yet.'}
            </p>
            {!hasActiveFilters && (
              <Link
                to="/dashboard/bins/new"
                state={{ from: listOrigin }}
                className="text-sm mt-2"
                style={{ color: 'var(--color-secondary)' }}
              >
                Register your first bin →
              </Link>
            )}
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: 'var(--color-bg)' }}>
                {['Bin ID', 'Name', 'Type', 'Ward', 'Fill Level', 'Status', 'Actions'].map(h => (
                  <th
                    key={h}
                    style={{
                      padding:   '0.75rem 1.5rem',
                      textAlign: 'left',
                      fontWeight: 600,
                      color:     'var(--color-text-muted)',
                      fontSize:  '0.75rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bins.map((bin, idx) => (
                <tr
                  key={bin.bin_id}
                  style={{
                    borderBottom: idx < bins.length - 1 ? '1px solid var(--color-border)' : 'none',
                    transition:   'background-color 0.1s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--color-bg)')}
                  onMouseLeave={e => (e.currentTarget.style.backgroundColor = '')}
                >
                  <td style={{ padding: '0.75rem 1.5rem', fontWeight: 600, color: 'var(--color-primary)' }}>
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
                  <td style={{ padding: '0.75rem 1.5rem', color: 'var(--color-text)' }}>
                    {bin.name}
                  </td>
                  <td style={{ padding: '0.75rem 1.5rem', color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
                    {bin.bin_type}
                  </td>
                  <td style={{ padding: '0.75rem 1.5rem', color: 'var(--color-text-muted)' }}>
                    {bin.ward}
                  </td>
                  <td style={{ padding: '0.75rem 1.5rem', minWidth: '140px' }}>
                    <FillLevelBar percentage={bin.fill_percentage} status={bin.status} />
                  </td>
                  <td style={{ padding: '0.75rem 1.5rem' }}>
                    <BinStatusBadge status={bin.status} />
                  </td>
                  <td style={{ padding: '0.75rem 1.5rem' }}>
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/dashboard/bins/${bin.bin_id}`}
                        state={{ from: listOrigin }}
                        style={{ color: 'var(--color-secondary)', fontSize: '0.875rem', fontWeight: 500 }}
                      >
                        View
                      </Link>
                      <Link
                        to={`/dashboard/bins/${bin.bin_id}/edit`}
                        state={{ from: listOrigin }}
                        style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}
                      >
                        Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Pagination ──────────────────────────────────────────────────── */}
      {!loading && count > 0 && (
        <div className="mt-4">
          <Pagination
            page={page}
            count={count}
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </div>
  )
}
