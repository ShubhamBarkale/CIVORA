import { useEffect } from 'react'
import { useMap } from 'react-leaflet'

/**
 * FitMapBounds — fits the Leaflet map to a set of coordinate pairs after mount,
 * and whenever the bounds array changes.
 *
 * Shared by BinsMapPage and the dashboard mini-map. Must be a child of
 * MapContainer so useMap() has access to the map instance.
 *
 * Props:
 *   bounds — array of [lat, lng] pairs; empty array leaves the map untouched
 *            (the caller's default centre/zoom stay in effect).
 *
 * Single-marker case: fitBounds on one point produces an unpredictably close
 * zoom, so we call setView at city level (zoom 14) instead.
 * Multiple markers: fitBounds with 40px padding and maxZoom 16 so nearby
 * clusters don't overshoot to street level.
 */
export default function FitMapBounds({ bounds }) {
  const map = useMap()

  useEffect(() => {
    if (bounds.length === 1) {
      map.setView(bounds[0], 14)
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 })
    }
  }, [map, bounds])

  return null
}
