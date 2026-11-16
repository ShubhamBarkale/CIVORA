import { Link } from 'react-router-dom'
import BinStatusBadge from './BinStatusBadge'
import FillLevelBar   from './FillLevelBar'

/**
 * MapMarkerPopup — content rendered inside a Leaflet Popup when a marker
 * is clicked on BinsMapPage.
 *
 * Pure render component: no state, no side effects.
 * Reuses BinStatusBadge and FillLevelBar unchanged.
 *
 * The "View details" link carries navigation state so the detail page's
 * back link returns to /dashboard/bins/map correctly.
 *
 * Props:
 *   bin  — geo object from GET /api/bins/geo/
 *          { bin_id, name, ward, status, fill_percentage, is_active }
 */
export default function MapMarkerPopup({ bin }) {
  return (
    <div style={{ minWidth: '200px', fontSize: '0.875rem' }}>

      {/* Header */}
      <div className="mb-1">
        <span style={{ fontWeight: 700, color: 'var(--color-primary)' }}>
          {bin.bin_id}
        </span>
        {bin.ward && (
          <span style={{ color: 'var(--color-text-muted)', marginLeft: '0.5rem' }}>
            · {bin.ward}
          </span>
        )}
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
      </div>
      <div className="mb-2" style={{ color: 'var(--color-text)' }}>
        {bin.name}
      </div>

      {/* Status + fill */}
      <div className="mb-1">
        <BinStatusBadge status={bin.status} />
      </div>
      <div className="mb-3">
        <FillLevelBar percentage={bin.fill_percentage} status={bin.status} />
      </div>

      {/* Detail link */}
      <Link
        to={`/dashboard/bins/${bin.bin_id}`}
        state={{ from: '/dashboard/bins/map' }}
        style={{ color: 'var(--color-secondary)', fontWeight: 500 }}
      >
        View details →
      </Link>
    </div>
  )
}
