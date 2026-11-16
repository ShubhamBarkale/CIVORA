/**
 * STATUS_COLORS — single source of truth for status fill colours.
 *
 * Used by:
 *   - FillLevelBar (bar fill)
 *   - BinsMapPage   (CircleMarker fillColor)
 *
 * Keep in sync with BinStatusBadge.jsx STYLES when updating status colours.
 * Note: these are fill/area colours, which differ from BinStatusBadge text
 * colours by design — a solid-colour region needs a different shade than
 * small text to achieve the same perceptual weight.
 */
export const STATUS_COLORS = {
  normal:   '#15803d',  // green
  high:     '#d97706',  // amber
  critical: '#dc2626',  // red
  offline:  '#94a3b8',  // slate (no data or stale)
  inactive: '#94a3b8',  // slate (same as offline — de-emphasised)
}
