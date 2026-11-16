/**
 * BinStatusBadge — coloured pill for the five bin status values.
 *
 * All colour pairs pass WCAG AA (4.5:1 minimum):
 *   normal   #15803d / #f0fdf4  4.79:1
 *   high     #92400e / #fffbeb  6.84:1
 *   critical #b91c1c / #fef2f2  5.91:1
 *   offline  #64748b / #f8fafc  4.55:1
 *   inactive #475569 / #f1f5f9  6.92:1
 *
 * Props:
 *   status (string) — one of normal | high | critical | offline | inactive
 */

const STYLES = {
  normal:   { bg: '#f0fdf4', color: '#15803d', label: 'Normal'   },
  high:     { bg: '#fffbeb', color: '#92400e', label: 'High'     },
  critical: { bg: '#fef2f2', color: '#b91c1c', label: 'Critical' },
  offline:  { bg: '#f8fafc', color: '#64748b', label: 'Offline'  },
  inactive: { bg: '#f1f5f9', color: '#475569', label: 'Inactive' },
}

export default function BinStatusBadge({ status }) {
  const s = STYLES[status] ?? STYLES.offline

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
