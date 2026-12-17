import { CircleMarker, Popup } from 'react-leaflet'

import { STATUS_COLORS }  from '../../utils/statusColors'
import MapMarkerPopup     from './MapMarkerPopup'

/**
 * BinCircleMarker — one status-coloured Leaflet CircleMarker with its popup.
 *
 * Shared by BinsMapPage (full map) and the dashboard mini-map so marker
 * styling and popup content stay defined exactly once.
 *
 * Props:
 *   bin — geo object from GET /api/bins/geo/
 *         { bin_id, name, ward, latitude, longitude, status, fill_percentage,
 *           is_active, is_demo }
 */
export default function BinCircleMarker({ bin }) {
  return (
    <CircleMarker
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
  )
}
