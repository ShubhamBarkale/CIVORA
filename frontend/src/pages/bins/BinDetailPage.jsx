import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Loader2, Pencil } from 'lucide-react'

import { getBin, updateBin }  from '../../services/binsApi'
import BinStatusBadge          from '../../components/bins/BinStatusBadge'
import FillLevelBar             from '../../components/bins/FillLevelBar'
import { formatDate, formatDateOnly } from '../../utils/formatDate'

/**
 * BinDetailPage — full detail view for a single bin.
 *
 * Back navigation:
 *   Uses location.state.from (set by BinsListPage or BinFormPage) or falls
 *   back safely to /dashboard/bins. Never uses navigate(-1).
 *
 * Edit link forwards the same `from` state so returning from the edit form
 *   also lands back on the originating list URL.
 *
 * Deactivation:
 *   Requires a two-step inline confirmation to prevent accidents.
 *   The deactivate button is not shown when is_active is already false.
 */

export default function BinDetailPage() {
  const { binId }    = useParams()
  const location     = useLocation()
  const navigate     = useNavigate()   // kept for potential future use
  const backTo       = location.state?.from ?? '/dashboard/bins'

  const [bin,                  setBin]                  = useState(null)
  const [loading,              setLoading]              = useState(true)
  const [error,                setError]                = useState('')
  const [confirmingDeactivate, setConfirmingDeactivate] = useState(false)
  const [deactivating,         setDeactivating]         = useState(false)
  const [deactivateError,      setDeactivateError]      = useState('')

  // ── Fetch bin ─────────────────────────────────────────────────────────────
  function fetchBin() {
    setLoading(true)
    setError('')
    getBin(binId)
      .then(({ data }) => setBin(data))
      .catch(() => setError('Failed to load bin details. Please try again.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchBin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [binId])

  // ── Deactivation ──────────────────────────────────────────────────────────
  async function handleDeactivate() {
    setDeactivating(true)
    setDeactivateError('')
    try {
      await updateBin(binId, { is_active: false })
      setConfirmingDeactivate(false)
      fetchBin()   // re-fetch to show updated status
    } catch (err) {
      const msg = err?.response?.data?.detail ?? 'Failed to deactivate bin.'
      setDeactivateError(msg)
    } finally {
      setDeactivating(false)
    }
  }

  // ── Loading / error states ─────────────────────────────────────────────────
  if (loading) {
    return (
      <div
        className="flex items-center justify-center py-20"
        style={{ color: 'var(--color-text-muted)' }}
      >
        <Loader2 size={20} className="animate-spin mr-2" />
        Loading bin details…
      </div>
    )
  }

  if (error || !bin) {
    return (
      <div className="max-w-2xl mx-auto">
        <Link to={backTo} className="text-sm" style={{ color: 'var(--color-secondary)' }}>
          ← Back to bins
        </Link>
        <div
          className="text-sm rounded-md px-3 py-2 mt-4"
          style={{
            backgroundColor: '#fef2f2',
            color:           'var(--color-error)',
            border:          '1px solid #fecaca',
          }}
          role="alert"
        >
          {error || 'Bin not found.'}
        </div>
      </div>
    )
  }

  // ── The edit link forwards the originating list URL ───────────────────────
  const editState = { from: backTo }

  return (
    <div className="max-w-3xl mx-auto">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <Link to={backTo} className="text-sm" style={{ color: 'var(--color-secondary)' }}>
            ← Back to bins
          </Link>
          <h2
            className="text-2xl font-bold tracking-tight mt-2"
            style={{ color: 'var(--color-primary)' }}
          >
            {bin.bin_id}
            {bin.is_demo && (
              <span style={{
                backgroundColor: '#fef3c7',
                color:           '#92400e',
                fontSize:        '0.75rem',
                fontWeight:      700,
                padding:         '2px 8px',
                borderRadius:    '999px',
                marginLeft:      '0.75rem',
                verticalAlign:   'middle',
              }}>
                DEMO
              </span>
            )}
          </h2>
          <p className="text-sm mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
            {bin.name}
          </p>
        </div>
        <Link
          to={`/dashboard/bins/${bin.bin_id}/edit`}
          state={editState}
          className="btn-primary"
        >
          <Pencil size={14} />
          Edit Bin
        </Link>
      </div>

      {/* ── Info card ──────────────────────────────────────────────────── */}
      <div className="card mb-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider mb-4"
            style={{ color: 'var(--color-text-muted)' }}>
          Bin Information
        </h3>
        <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem 1.5rem' }}>
          <Detail label="Bin ID"       value={bin.bin_id} />
          <Detail label="Name"         value={bin.name} />
          <Detail label="Type"         value={bin.bin_type} style={{ textTransform: 'capitalize' }} />
          <Detail label="Ward"         value={bin.ward} />
          <Detail label="Capacity"     value={`${bin.capacity_litres} L`} />
          <Detail label="Installed"    value={formatDateOnly(bin.installation_date)} />
          <Detail label="Latitude"     value={bin.latitude} />
          <Detail label="Longitude"    value={bin.longitude} />
          <div>
            <dt className="text-xs font-medium mb-1" style={{ color: 'var(--color-text-muted)' }}>
              Status
            </dt>
            <dd>
              <BinStatusBadge status={bin.status} />
            </dd>
          </div>
          <Detail
            label="Last updated"
            value={bin.last_reading_at ? formatDate(bin.last_reading_at) : 'No readings yet'}
          />
        </dl>
      </div>

      {/* ── Fill level card ─────────────────────────────────────────────── */}
      <div className="card mb-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider mb-4"
            style={{ color: 'var(--color-text-muted)' }}>
          Fill Level
        </h3>
        <FillLevelBar percentage={bin.fill_percentage} status={bin.status} />
        {bin.last_reading_at && (
          <p className="text-xs mt-2" style={{ color: 'var(--color-text-muted)' }}>
            Last reading recorded {formatDate(bin.last_reading_at)}
          </p>
        )}
      </div>

      {/* ── Recent readings ─────────────────────────────────────────────── */}
      <div className="card mb-4" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--color-border)' }}>
          <h3 className="text-sm font-semibold uppercase tracking-wider"
              style={{ color: 'var(--color-text-muted)' }}>
            Recent Readings
            <span style={{ fontWeight: 400, marginLeft: '0.5rem', textTransform: 'none', letterSpacing: 0 }}>
              (last {bin.recent_readings?.length ?? 0})
            </span>
          </h3>
        </div>
        {!bin.recent_readings || bin.recent_readings.length === 0 ? (
          <p
            className="text-sm px-6 py-6"
            style={{ color: 'var(--color-text-muted)' }}
          >
            No readings recorded yet.
          </p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ backgroundColor: 'var(--color-bg)' }}>
                {['#', 'Fill %', 'Source', 'Recorded at'].map(h => (
                  <th
                    key={h}
                    style={{
                      padding:        '0.625rem 1.5rem',
                      textAlign:      'left',
                      fontWeight:     600,
                      color:          'var(--color-text-muted)',
                      fontSize:       '0.75rem',
                      textTransform:  'uppercase',
                      letterSpacing:  '0.05em',
                      borderBottom:   '1px solid var(--color-border)',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bin.recent_readings.map((r, idx) => (
                <tr
                  key={r.id}
                  style={{
                    borderBottom: idx < bin.recent_readings.length - 1
                      ? '1px solid var(--color-border)'
                      : 'none',
                  }}
                >
                  <td style={{ padding: '0.625rem 1.5rem', color: 'var(--color-text-muted)' }}>
                    {idx + 1}
                  </td>
                  <td style={{ padding: '0.625rem 1.5rem', fontWeight: 500, color: 'var(--color-text)' }}>
                    {r.fill_percentage}%
                  </td>
                  <td style={{ padding: '0.625rem 1.5rem', color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
                    {r.source}
                  </td>
                  <td style={{ padding: '0.625rem 1.5rem', color: 'var(--color-text-muted)' }}>
                    {formatDate(r.recorded_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Deactivation ────────────────────────────────────────────────── */}
      {bin.is_active && (
        <div
          className="card"
          style={{ borderColor: '#fecaca' }}
        >
          <h3
            className="text-sm font-semibold mb-2"
            style={{ color: 'var(--color-error)' }}
          >
            Deactivate Bin
          </h3>

          {!confirmingDeactivate ? (
            <>
              <p className="text-sm mb-3" style={{ color: 'var(--color-text-muted)' }}>
                Deactivating this bin will mark it as inactive. All reading history is preserved.
                The bin can be re-activated from the edit form.
              </p>
              <button
                onClick={() => setConfirmingDeactivate(true)}
                className="text-sm font-medium px-3 py-1.5 rounded-md"
                style={{
                  color:           'var(--color-error)',
                  border:          '1px solid #fecaca',
                  backgroundColor: '#fef2f2',
                  cursor:          'pointer',
                }}
              >
                Deactivate Bin
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium mb-3" style={{ color: 'var(--color-text)' }}>
                Are you sure you want to deactivate <strong>{bin.bin_id}</strong>?
                This will mark it as inactive immediately.
              </p>
              {deactivateError && (
                <p className="text-sm mb-3" style={{ color: 'var(--color-error)' }} role="alert">
                  {deactivateError}
                </p>
              )}
              <div className="flex items-center gap-3">
                <button
                  onClick={handleDeactivate}
                  disabled={deactivating}
                  className="flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-md"
                  style={{
                    color:           '#ffffff',
                    backgroundColor: 'var(--color-error)',
                    border:          'none',
                    cursor:          deactivating ? 'not-allowed' : 'pointer',
                    opacity:         deactivating ? 0.6 : 1,
                  }}
                >
                  {deactivating && <Loader2 size={13} className="animate-spin" />}
                  {deactivating ? 'Deactivating…' : 'Yes, deactivate'}
                </button>
                <button
                  onClick={() => { setConfirmingDeactivate(false); setDeactivateError('') }}
                  disabled={deactivating}
                  className="text-sm"
                  style={{
                    color:      'var(--color-text-muted)',
                    background: 'none',
                    border:     'none',
                    cursor:     'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      )}

    </div>
  )
}

// ── Detail row helper ──────────────────────────────────────────────────────

function Detail({ label, value, style: extraStyle }) {
  return (
    <div>
      <dt className="text-xs font-medium mb-0.5" style={{ color: 'var(--color-text-muted)' }}>
        {label}
      </dt>
      <dd
        className="text-sm"
        style={{ color: 'var(--color-text)', ...extraStyle }}
      >
        {value ?? '—'}
      </dd>
    </div>
  )
}
