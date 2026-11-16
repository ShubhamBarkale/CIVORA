import { STATUS_COLORS } from '../../utils/statusColors'

/**
 * FillLevelBar — horizontal fill percentage bar, colour-coded by status.
 *
 * Props:
 *   percentage  (number | null)  0–100 or null when no reading exists
 *   status      (string)         bin status — drives bar colour
 */

export default function FillLevelBar({ percentage, status }) {
  if (percentage === null || percentage === undefined) {
    return (
      <span className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
        No data
      </span>
    )
  }

  const color   = STATUS_COLORS[status] ?? STATUS_COLORS.offline
  const clamped = Math.min(100, Math.max(0, percentage))

  return (
    <div className="flex items-center gap-2">
      {/* Track */}
      <div
        className="flex-1 rounded-full overflow-hidden"
        style={{
          height:          '8px',
          backgroundColor: 'var(--color-border)',
          minWidth:        '80px',
        }}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Fill level ${clamped}%`}
      >
        {/* Fill */}
        <div
          style={{
            width:           `${clamped}%`,
            height:          '100%',
            backgroundColor: color,
            transition:      'width 0.3s ease',
          }}
        />
      </div>
      {/* Label */}
      <span
        className="text-sm font-medium tabular-nums"
        style={{ color: 'var(--color-text)', minWidth: '36px' }}
      >
        {clamped}%
      </span>
    </div>
  )
}
