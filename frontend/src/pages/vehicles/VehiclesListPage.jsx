import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Plus, Search, X } from 'lucide-react'

import { getVehicles }               from '../../services/vehiclesApi'
import { getWards }                   from '../../services/binsApi'
import VehicleStatusBadge             from '../../components/vehicles/VehicleStatusBadge'
import Pagination                     from '../../components/bins/Pagination'

/**
 * VehiclesListPage — paginated, filterable table of the municipal fleet.
 *
 * Structure cloned from EmployeesListPage/BinsListPage: URL search parameters
 * are the single source of truth for filter and page state (Back/Forward and
 * bookmarks restore the exact view), rawSearch is debounced (300 ms) before
 * being written to the URL, and the fetch effect reads only URL-derived
 * values. Availability shown in the table and the ?availability= filter both
 * come from the backend's derived status — nothing is computed here.
 */

const VEHICLE_TYPES = [
  { value: 'pickup',     label: 'Pickup'     },
  { value: 'tipper',     label: 'Tipper'     },
  { value: 'compactor',  label: 'Compactor'  },
  { value: 'mini_truck', label: 'Mini Truck' },
]

const AVAILABILITY_OPTIONS = [
  { value: '',            label: 'All availabilities' },
  { value: 'available',   label: 'Available'          },
  { value: 'assigned',    label: 'Assigned'           },
  { value: 'maintenance', label: 'Maintenance'        },
  { value: 'inactive',    label: 'Inactive'           },
]

const ACTIVE_OPTIONS = [
  { value: '',      label: 'All statuses' },
  { value: 'true',  label: 'Active'       },
  { value: 'false', label: 'Inactive'     },
]

export default function VehiclesListPage() {
  const location                        = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()

  // ── URL-derived values (source of truth for fetching) ─────────────────────
  const urlSearch     = searchParams.get('search')       || ''
  const ward          = searchParams.get('ward')         || ''
  const vehicleType   = searchParams.get('vehicle_type') || ''
  const availability  = searchParams.get('availability') || ''
  const activeFilter  = searchParams.get('is_active')   || ''
  const page          = parseInt(searchParams.get('page') || '1', 10)

  // ── Local input state (drives the search <input> only) ────────────────────
  const [rawSearch, setRawSearch] = useState(urlSearch)

  // ── List data ─────────────────────────────────────────────────────────────
  const [vehicles, setVehicles] = useState([])
  const [count,     setCount]   = useState(0)
  const [loading,   setLoading] = useState(true)
  const [error,     setError]   = useState('')

  // ── Ward dropdown state (options come from the bins wards API) ────────────
  const [wardOptions,  setWardOptions]  = useState([])
  const [wardsLoading, setWardsLoading] = useState(true)

  useEffect(() => {
    setRawSearch(urlSearch)
  }, [urlSearch])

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

    getVehicles({
      search: urlSearch, ward,
      vehicle_type: vehicleType, availability,
      is_active: activeFilter, page,
    })
      .then(({ data }) => {
        if (!cancelled) {
          setVehicles(data.results)
          setCount(data.count)
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(err?.response?.data?.detail ?? 'Failed to load vehicles. Please try again.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [urlSearch, ward, vehicleType, availability, activeFilter, page])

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

  const hasActiveFilters = urlSearch || ward || vehicleType || availability || activeFilter

  const listOrigin = location.pathname + location.search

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
  const cell        = { padding: '0.75rem 1.5rem' }

  const typeLabel = (value) =>
    VEHICLE_TYPES.find(t => t.value === value)?.label ?? value

  return (
    <div>
      {/* ── Page header ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2
            className="text-2xl font-bold tracking-tight"
            style={{ color: 'var(--color-primary)' }}
          >
            Vehicles
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
            {count > 0
              ? `${count} vehicle${count !== 1 ? 's' : ''} registered`
              : 'No vehicles registered yet'}
          </p>
        </div>
        <Link
          to="/dashboard/vehicles/new"
          state={{ from: listOrigin }}
          className="btn-primary"
        >
          <Plus size={15} />
          Register Vehicle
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
              placeholder="Search by registration, ward or driver…"
              value={rawSearch}
              onChange={e => setRawSearch(e.target.value)}
              style={{ ...inputStyle, paddingLeft: '2rem', width: '100%' }}
              onFocus={e => (e.target.style.borderColor = 'var(--color-secondary)')}
              onBlur={e  => (e.target.style.borderColor = 'var(--color-border)')}
              aria-label="Search vehicles"
            />
          </div>

          {/* Ward */}
          <select
            value={ward}
            onChange={e => setParam('ward', e.target.value)}
            disabled={wardsLoading}
            style={{ ...selectStyle, minWidth: '130px', opacity: wardsLoading ? 0.6 : 1 }}
            aria-label="Filter by ward"
          >
            <option value="">All Wards</option>
            {ward && !wardOptions.includes(ward) && (
              <option value={ward}>{ward}</option>
            )}
            {wardOptions.map(w => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>

          {/* Type */}
          <select
            value={vehicleType}
            onChange={e => setParam('vehicle_type', e.target.value)}
            style={selectStyle}
            aria-label="Filter by vehicle type"
          >
            <option value="">All types</option>
            {VEHICLE_TYPES.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>

          {/* Availability */}
          <select
            value={availability}
            onChange={e => setParam('availability', e.target.value)}
            style={selectStyle}
            aria-label="Filter by availability"
          >
            {AVAILABILITY_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>

          {/* Active status */}
          <select
            value={activeFilter}
            onChange={e => setParam('is_active', e.target.value)}
            style={selectStyle}
            aria-label="Filter by active status"
          >
            {ACTIVE_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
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
        ) : vehicles.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center py-16 text-center"
            style={{ color: 'var(--color-text-muted)' }}
          >
            <p className="font-medium text-sm">
              {hasActiveFilters
                ? 'No vehicles match the current filters.'
                : 'No vehicles registered yet.'}
            </p>
            {!hasActiveFilters && (
              <Link
                to="/dashboard/vehicles/new"
                state={{ from: listOrigin }}
                className="text-sm mt-2"
                style={{ color: 'var(--color-secondary)' }}
              >
                Register your first vehicle →
              </Link>
            )}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '760px', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: 'var(--color-bg)' }}>
                  {['Registration', 'Type', 'Capacity', 'Ward', 'Driver', 'Availability', 'Actions'].map(h => (
                    <th
                      key={h}
                      style={{
                        padding:       '0.75rem 1.5rem',
                        textAlign:     'left',
                        fontWeight:    600,
                        color:         'var(--color-text-muted)',
                        fontSize:      '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing:'0.05em',
                        whiteSpace:    'nowrap',
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {vehicles.map((v, idx) => (
                  <tr
                    key={v.registration_number}
                    style={{
                      borderBottom: idx < vehicles.length - 1 ? '1px solid var(--color-border)' : 'none',
                      transition:   'background-color 0.1s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--color-bg)')}
                    onMouseLeave={e => (e.currentTarget.style.backgroundColor = '')}
                  >
                    <td style={{ ...cell, fontWeight: 600, color: 'var(--color-primary)' }}>
                      {v.registration_number}
                    </td>
                    <td style={{ ...cell, color: 'var(--color-text)' }}>
                      {typeLabel(v.vehicle_type)}
                    </td>
                    <td style={{ ...cell, color: 'var(--color-text-muted)' }}>
                      {v.capacity_kg != null ? `${v.capacity_kg} kg` : '—'}
                    </td>
                    <td style={{ ...cell, color: 'var(--color-text-muted)' }}>
                      {v.ward || '—'}
                    </td>
                    <td style={{ ...cell, color: 'var(--color-text)' }}>
                      {v.assigned_driver ?? '—'}
                    </td>
                    <td style={cell}>
                      <VehicleStatusBadge status={v.status} />
                    </td>
                    <td style={cell}>
                      <div className="flex items-center gap-3">
                        <Link
                          to={`/dashboard/vehicles/${encodeURIComponent(v.registration_number)}`}
                          state={{ from: listOrigin }}
                          style={{ color: 'var(--color-secondary)', fontSize: '0.875rem', fontWeight: 500 }}
                        >
                          View
                        </Link>
                        <Link
                          to={`/dashboard/vehicles/${encodeURIComponent(v.registration_number)}/edit`}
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
          </div>
        )}
      </div>

      {/* ── Pagination ──────────────────────────────────────────────────── */}
      {!loading && count > 0 && (
        <div className="mt-4">
          <Pagination
            page={page}
            count={count}
            noun="vehicles"
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </div>
  )
}
