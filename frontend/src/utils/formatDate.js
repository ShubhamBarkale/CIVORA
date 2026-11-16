/**
 * formatDate — convert an ISO 8601 datetime string to a readable local string.
 *
 * Returns '—' for null, undefined or empty input.
 *
 * Example output: "16 Nov 2026, 09:00"
 */
export function formatDate(isoString) {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleString('en-GB', {
    day:    '2-digit',
    month:  'short',
    year:   'numeric',
    hour:   '2-digit',
    minute: '2-digit',
  })
}

/**
 * formatDateOnly — date without time component.
 * Example output: "16 Nov 2026"
 */
export function formatDateOnly(isoString) {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleDateString('en-GB', {
    day:   '2-digit',
    month: 'short',
    year:  'numeric',
  })
}
