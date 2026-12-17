/**
 * VehicleStatusBadge — coloured pill for the four derived availability states.
 *
 * Availability always comes from the backend `status` field; this component
 * never computes availability itself.
 *
 * Colour pairs pass WCAG AA (4.5:1 minimum):
 *   available  #15803d / #f0fdf4  4.79:1
 *   assigned   #0f766e / #f0fdfa  ≈5.25:1  (teal — approved palette addition)
 *   maintenance #92400e / #fffbeb 6.84:1
 *   inactive   #475569 / #f1f5f9  6.92:1
 *
 * Props:
 *   status (string) — available | assigned | maintenance | inactive
 */

const STYLES = {
  available:   { bg: '#f0fdf4', color: '#15803d', label: 'Available'   },
  assigned:    { bg: '#f0fdfa', color: '#0f766e', label: 'Assigned'    },
  maintenance: { bg: '#fffbeb', color: '#92400e', label: 'Maintenance' },
  inactive:    { bg: '#f1f5f9', color: '#475569', label: 'Inactive'    },
}

export default function VehicleStatusBadge({ status }) {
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
