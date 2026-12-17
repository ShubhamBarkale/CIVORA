/**
 * EmployeeStatusBadge — coloured pill for the two employment statuses.
 *
 * Colour pairs pass WCAG AA (4.5:1 minimum), mirroring BinStatusBadge:
 *   active   #15803d / #f0fdf4  4.79:1
 *   inactive #475569 / #f1f5f9  6.92:1
 *
 * Props:
 *   status (string) — 'active' | 'inactive'
 */

const STYLES = {
  active:   { bg: '#f0fdf4', color: '#15803d', label: 'Active'   },
  inactive: { bg: '#f1f5f9', color: '#475569', label: 'Inactive' },
}

export default function EmployeeStatusBadge({ status }) {
  const s = STYLES[status] ?? STYLES.inactive

  return (
    <span
      style={{
        backgroundColor: s.bg,
        color:            s.color,
        display:          'inline-block',
        padding:          '0.125rem 0.625rem',
        borderRadius:     '9999px',
        fontSize:         '0.75rem',
        fontWeight:       600,
        lineHeight:       '1.5rem',
        whiteSpace:       'nowrap',
      }}
    >
      {s.label}
    </span>
  )
}
