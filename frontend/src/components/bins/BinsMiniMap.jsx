import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapContainer, TileLayer } from 'react-leaflet'
import { RefreshCw } from 'lucide-react'
import 'leaflet/dist/leaflet.css'

import { getBinsGeo } from '../../services/binsApi'
import BinCircleMarker from './BinCircleMarker'
import FitMapBounds     from './FitMapBounds'

/**
 * BinsMiniMap — compact dashboard map of every bin with coordinates.
 *
 * Data: GET /api/bins/geo/ — the same flat, unpaginated payload the full
 * Bin Map page uses, fetched through the shared authenticated Axios
 * instance. Markers, colours, fit-to-bounds behaviour and popups all come
 * from the components shared with BinsMapPage, so the two views can never
 * drift apart. No fake vehicle markers or live tracking — bins only.
 *
 * The map keeps a fixed 320px dashboard height; width follows its card.
 * Popups' "View details" links carry the Bin Map page as their back target,
 * matching the existing popup behaviour.
 */

// Same fallback centre as BinsMapPage — Nashik, Maharashtra, India
const DEFAULT_CENTER = [19.9975, 73.7898]
const DEFAULT_ZOOM   = 12

export default function BinsMiniMap() {
  const [bins,       setBins]       = useState([])
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    getBinsGeo()
      .then(({ data }) => {
        if (!cancelled) setBins(data)
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load bin locations. Please try again.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [retryCount])

  const bounds = useMemo(
    () => bins.map(b => [parseFloat(b.latitude), parseFloat(b.longitude)]),
    [bins]
  )

  return (
    <div className="mt-6">
      {/* Section header + link to the full map page */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-lg font-bold" style={{ color: 'var(--color-primary)' }}>
            Bin Locations
          </h3>
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            All registered bins, coloured by status
          </p>
        </div>
        <Link
          to="/dashboard/bins/map"
          className="text-sm shrink-0"
          style={{ color: 'var(--color-secondary)', fontWeight: 500 }}
        >
          View full map →
        </Link>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          // Skeleton — pulse block matching the map's fixed height
          <div
            className="animate-pulse"
            style={{ height: '320px', backgroundColor: 'var(--color-bg)' }}
          />
        ) : error ? (
          // Error state + retry
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <p className="text-sm mb-3" style={{ color: 'var(--color-error)' }} role="alert">
              {error}
            </p>
            <button onClick={() => setRetryCount(c => c + 1)} className="btn-primary">
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        ) : bins.length === 0 ? (
          // Empty state — endpoint reachable but no geolocated bins
          <div
            className="flex flex-col items-center justify-center py-12 text-center"
            style={{ color: 'var(--color-text-muted)' }}
          >
            <p className="font-medium text-sm">No bins with GPS coordinates found.</p>
            <Link
              to="/dashboard/bins/new"
              className="text-sm mt-2"
              style={{ color: 'var(--color-secondary)' }}
            >
              Register a bin →
            </Link>
          </div>
        ) : (
          // Inline height overrides the .leaflet-container { height: 500px }
          // rule so the dashboard keeps its compact fixed height.
          <MapContainer
            center={DEFAULT_CENTER}
            zoom={DEFAULT_ZOOM}
            style={{ width: '100%', height: '320px' }}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              maxZoom={19}
            />
            <FitMapBounds bounds={bounds} />
            {bins.map(bin => (
              <BinCircleMarker key={bin.bin_id} bin={bin} />
            ))}
          </MapContainer>
        )}
      </div>
    </div>
  )
}
