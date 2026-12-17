import { ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * Pagination — previous/next controls with item range summary.
 *
 * Props:
 *   page         (number)    current 1-based page number
 *   count        (number)    total item count from API
 *   pageSize     (number)    items per page (default 20, matches backend PAGE_SIZE)
 *   noun         (string)    summary label (default 'bins'; employees/vehicles pass their own)
 *   onPageChange (function)  called with the new page number
 */
export default function Pagination({ page, count, pageSize = 20, noun = 'bins', onPageChange }) {
  const totalPages = Math.ceil(count / pageSize)
  const from       = count === 0 ? 0 : (page - 1) * pageSize + 1
  const to         = Math.min(page * pageSize, count)
  const isFirst    = page <= 1
  const isLast     = page >= totalPages

  if (count === 0) return null

  const btnBase = {
    display:         'inline-flex',
    alignItems:      'center',
    gap:             '0.25rem',
    padding:         '0.375rem 0.75rem',
    borderRadius:    'var(--radius-md)',
    fontSize:        '0.875rem',
    fontWeight:      500,
    cursor:          'pointer',
    border:          '1px solid var(--color-border)',
    backgroundColor: 'var(--color-surface)',
    color:           'var(--color-text)',
    transition:      'background-color 0.15s',
  }

  const btnDisabled = {
    ...btnBase,
    opacity: 0.4,
    cursor:  'not-allowed',
  }

  return (
    <div className="flex items-center justify-between">
      {/* Summary */}
      <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
        Showing <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>{from}–{to}</span> of{' '}
        <span style={{ color: 'var(--color-text)', fontWeight: 500 }}>{count}</span> {noun}
      </p>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => !isFirst && onPageChange(page - 1)}
          disabled={isFirst}
          style={isFirst ? btnDisabled : btnBase}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />
          Previous
        </button>

        <span className="text-sm px-2" style={{ color: 'var(--color-text-muted)' }}>
          {page} / {totalPages}
        </span>

        <button
          onClick={() => !isLast && onPageChange(page + 1)}
          disabled={isLast}
          style={isLast ? btnDisabled : btnBase}
          aria-label="Next page"
        >
          Next
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  )
}
