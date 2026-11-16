import { useEffect, useMemo, useState } from 'react'
import { Link }                          from 'react-router-dom'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { Loader2, RefreshCw }             from 'lucide-react'
import 'leaflet/dist/leaflet.css'

import { getBinsGeo }     from '../../services/binsApi'
import { STATUS_COLORS }  from '../../utils/statusColors'
import BinStatusBadge     from '../../components/bins/BinStatusBadge'
import MapMarkerPopup     from '../../components/bins/MapMarkerPopup'

/**
 * BinsMapPage — geographical view of all registered bins.
 *
 * Data: GET /api/bins/geo/ — flat list, includes inactive bins, no pagination.
 * Markers: CircleMarker (SVG, no asset dependencies) coloured by STATUS_COLORS.
 * Map: fitBounds() centres on all loaded bins with 40px padding, maxZoom 16.
 * Filter: client-side status filter — no extra API calls.
 * Attribution: OSM attribution passed to TileLayer, rendered automatically.
 *
 * Back navigation: "← Back to bins" links to /dashboard/bins.
 * From map → detail: state={{ from: '/dashboard/bins/map' }} on each marker
 *   popup link (set inside MapMarkerPopup).
 */

const STATUS_OPTIONS = [
  { value: '',         label: 'All'      },
  { value: 'normal',   label: 'Normal'   },
  { value: 'high',     label: 'High'     },
  { value: 'critical', label: 'Critical' },
  { value: 'offline',  label: 'Offline'  },
  { value: 'inactive', label: 'Inactive' },
]

// Fallback centre when no bins have coordinates — Nashik, Maharashtra, India
const DEFAULT_CENTER = [19.9975, 73.7898]
const DEFAULT_ZOOM   = 12

// ── FitBounds child component ─────────────────────────────────────────────────
// Calls map.fitBounds() after mount whenever the bounds change.
// Must be a child of MapContainer so useMap() has access to the map instance.
function FitBounds({ bounds }) {
  const map = useMap()

  useEffect(() => {
    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 })
    }
  }, [map, bounds])

  return null
}

// ── Main component ────────────────────────────────────────────────────────────
export default function BinsMapPage() {
  const [bins,         setBins]         = useState([])
  const [loading,      setLoading]      = useState(true)
  const [error,        setError]        = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  function fetchGeo() {
    setLoading(true)
    setError('')
    getBinsGeo()
      .then(({ data }) => setBins(data))
      .catch(() => setError('Failed to load bin locations. Please try again.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchGeo() }, [])

  // Client-side filter — no re-fetch
  const visibleBins = useMemo(
    () => statusFilter ? bins.filter(b => b.status === statusFilter) : bins,
    [bins, statusFilter]
  )

  // Bounds for fitBounds — computed from ALL loaded bins (not just visible ones)
  // so the initial view always shows the full dataset.
  const bounds = useMemo(
    () => bins.map(b => [parseFloat(b.latitude), parseFloat(b.longitude)]),
    [bins]
  )

  // Status summary counts (over all bins, not filtered)
  const counts = useMemo(() => {
    const c = { total: bins.length, critical: 0, offline: 0, inactive: 0 }
    bins.forEach(b => {
      if (b.status === 'critical') c.critical++
      if (b.status === 'offline')  c.offline++
      if (b.status === 'inactive') c.inactive++
    })
    return c
  }, [bins])

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div>

      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight"
              style={{ color: 'var(--color-primary)' }}>
            Bin Map
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
            Geographical view of all registered bins
          </p>
        </div>
        <Link to="/dashboard/bins" className="text-sm"
              style={{ color: 'var(--color-secondary)' }}>
          ← Back to bins
        </Link>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="card flex items-center justify-center py-20"
             style={{ color: 'var(--color-text-muted)' }}>
          <Loader2 size={20} className="animate-spin mr-2" />
          Loading bin locations…
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <div className="card">
          <div className="text-sm rounded-md px-3 py-2 mb-4"
               style={{
                 backgroundColor: '#fef2f2',
                 color:           'var(--color-error)',
                 border:          '1px solid #fecaca',
               }}
               role="alert">
            {error}
          </div>
          <button
            onClick={fetchGeo}
            className="flex items-center gap-1.5 text-sm btn-primary"
          >
            <RefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && bins.length === 0 && (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <p className="font-medium" style={{ color: 'var(--color-text)' }}>
            No bins with GPS coordinates found.
          </p>
          <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
            Register bins with valid coordinates to see them on the map.
          </p>
          <Link
            to="/dashboard/bins/new"
            state={{ from: '/dashboard/bins/map' }}
            className="text-sm mt-3"
            style={{ color: 'var(--color-secondary)' }}
          >
            → Register a bin
          </Link>
        </div>
      )}

      {/* Map + controls */}
      {!loading && !error && bins.length > 0 && (
        <>
          {/* Status filter */}
          <div className="card mb-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider mr-1"
                    style={{ color: 'var(--color-text-muted)' }}>
                Show:
              </span>
              {STATUS_OPTIONS.map(opt => {
                const isActive = statusFilter === opt.value
                return (
                  <button
                    key={opt.value}
                    onClick={() => setStatusFilter(opt.value)}
                    style={{
                      padding:         '0.25rem 0.75rem',
                      borderRadius:    '9999px',
                      fontSize:        '0.75rem',
                      fontWeight:      isActive ? 700 : 500,
                      border:          `1px solid ${isActive ? 'var(--color-primary)' : 'var(--color-border)'}`,
                      backgroundColor: isActive ? 'var(--color-primary)' : 'var(--color-surface)',
                      color:           isActive ? '#ffffff' : 'var(--color-text)',
                      cursor:          'pointer',
                      transition:      'all 0.15s',
                    }}
                  >
                    {opt.label}
                    {opt.value === '' && counts.total > 0 && (
                      <span style={{ marginLeft: '0.375rem', opacity: 0.75 }}>
                        ({counts.total})
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Leaflet map */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <MapContainer
              center={DEFAULT_CENTER}
              zoom={DEFAULT_ZOOM}
              style={{ width: '100%' }}
              // className="leaflet-container" is set automatically by Leaflet
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                maxZoom={19}
              />

              {/* Fit all bins into view on initial load */}
              <FitBounds bounds={bounds} />

              {/* One CircleMarker per visible bin */}
              {visibleBins.map(bin => (
                <CircleMarker
                  key={bin.bin_id}
                  center={[parseFloat(bin.latitude), parseFloat(bin.longitude)]}
                  radius={8}
                  pathOptions={{
                    color:       '#ffffff',       // white border
                    weight:      1.5,
                    fillColor:   STATUS_COLORS[bin.status] ?? STATUS_COLORS.offline,
                    fillOpacity: 0.9,
                  }}
                >
                  <Popup minWidth={220}>
                    <MapMarkerPopup bin={bin} />
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>

          {/* Summary row */}
          <div className="flex flex-wrap items-center gap-4 mt-4">
            <SummaryDot color={STATUS_COLORS.normal}   label={`${counts.total} total`} />
            {counts.critical > 0 && (
              <SummaryDot color={STATUS_COLORS.critical}
                          label={`${counts.critical} critical`} />
            )}
            {counts.offline > 0 && (
              <SummaryDot color={STATUS_COLORS.offline}
                          label={`${counts.offline} offline`} />
            )}
            {counts.inactive > 0 && (
              <SummaryDot color={STATUS_COLORS.inactive}
                          label={`${counts.inactive} inactive`} />
            )}
          </div>
        </>
      )}
    </div>
  )
}

// ── Summary dot helper ────────────────────────────────────────────────────────
function SummaryDot({ color, label }) {
  return (
    <div className="flex items-center gap-1.5 text-sm"
         style={{ color: 'var(--color-text-muted)' }}>
      <span style={{
        width:           '10px',
        height:          '10px',
        borderRadius:    '50%',
        backgroundColor: color,
        display:         'inline-block',
        flexShrink:      0,
      }} />
      {label}
    </div>
  )
}
