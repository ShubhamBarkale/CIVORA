import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { AlertTriangle, Loader2, Pencil } from 'lucide-react'

import { getVehicle, updateVehicle } from '../../services/vehiclesApi'
import VehicleStatusBadge from '../../components/vehicles/VehicleStatusBadge'
import { formatDate, formatDateOnly } from '../../utils/formatDate'

/**
 * VehicleDetailPage — full detail view for a single vehicle, cloned from
 * EmployeeDetailPage. Back navigation uses location.state.from or falls back
 * to /dashboard/vehicles. Availability always comes from the backend's derived
 * `status`. Deactivation uses the two-step inline confirmation via PATCH.
 */

const TYPE_LABELS = {
  pickup:     'Pickup',
  tipper:     'Tipper',
  compactor:  'Compactor',
  mini_truck: 'Mini Truck',
}

export default function VehicleDetailPage() {
  const { registrationNumber } = useParams()
  const location = useLocation()
  const backTo   = location.state?.from ?? '/dashboard/vehicles'

  const [vehicle,       setVehicle]       = useState(null)
  const [loading,       setLoading]       = useState(true)
  const [error,         setError]         = useState('')
  const [confirmingDeactivate, setConfirmingDeactivate] = useState(false)
  const [deactivating,         setDeactivating]         = useState(false)
  const [deactivateError,      setDeactivateError]     = useState('')

  function fetchVehicle() {
    setLoading(true)
    setError('')
    getVehicle(registrationNumber)
      .then(({ data }) => setVehicle(data))
      .catch(() => setError('Failed to load vehicle details. Please try again.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchVehicle()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registrationNumber])

  async function handleDeactivate() {
    setDeactivating(true)
    setDeactivateError('')
    try {
      await updateVehicle(registrationNumber, { is_active: false })
      setConfirmingDeactivate(false)
      fetchVehicle()
    } catch (err) {
      const msg = err?.response?.data?.detail ?? 'Failed to deactivate vehicle.'
      setDeactivateError(msg)
    } finally {
      setDeactivating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20" style={{ color: 'var(--color-text-muted)' }}>
        <Loader2 size={20} className="animate-spin mr-2" />
        Loading vehicle details…
      </div>
    )
  }

  if (error || !vehicle) {
    return (
      <div className="max-w-2xl mx-auto">
        <Link to={backTo} className="text-sm" style={{ color: 'var(--color-secondary)' }}>
          ← Back to vehicles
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
          {error || 'Vehicle not found.'}
        </div>
      </div>
    )
  }

  const editPath = `/dashboard/vehicles/${encodeURIComponent(vehicle.registration_number)}/edit`

  return (
    <div className="max-w-3xl mx-auto">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <Link to={backTo} className="text-sm" style={{ color: 'var(--color-secondary)' }}>
            ← Back to vehicles
          </Link>
          <h2
            className="text-2xl font-bold tracking-tight mt-2"
            style={{ color: 'var(--color-primary)' }}
          >
            {vehicle.registration_number}
          </h2>
          <p className="text-sm mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
            {TYPE_LABELS[vehicle.vehicle_type] ?? vehicle.vehicle_type}
          </p>
        </div>
        <Link to={editPath} state={{ from: backTo }} className="btn-primary">
          <Pencil size={14} />
          Edit Vehicle
        </Link>
      </div>

      {/* ── Amber warning when the assigned driver became inactive ─────── */}
      {vehicle.driver_inactive && (
        <div
          className="text-sm rounded-md px-3 py-2 mb-4 flex items-center gap-2"
          style={{
            backgroundColor: '#fffbeb',
            color:           '#92400e',
            border:          '1px solid #fde68a',
          }}
          role="alert"
        >
          <AlertTriangle size={15} />
          <span>
            The assigned driver ({vehicle.assigned_driver}) is currently inactive.
            Reassign or reactivate the employee — this assignment is preserved, not cleared.
          </span>
        </div>
      )}

      {/* ── Info card ──────────────────────────────────────────────────── */}
      <div className="card mb-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider mb-4"
            style={{ color: 'var(--color-text-muted)' }}>
          Vehicle Information
        </h3>
        <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem 1.5rem' }}>
          <Detail label="Registration"   value={vehicle.registration_number} />
          <Detail label="Vehicle type"    value={TYPE_LABELS[vehicle.vehicle_type] ?? vehicle.vehicle_type} />
          <Detail label="Ward"           value={vehicle.ward} />
          <Detail label="Capacity"       value={vehicle.capacity_kg != null ? `${vehicle.capacity_kg} kg` : null} />
          <Detail label="Insurance expiry" value={formatDateOnly(vehicle.insurance_expiry_date)} />
          <Detail label="Fitness expiry"   value={formatDateOnly(vehicle.fitness_expiry_date)} />
          <div>
            <dt className="text-xs font-medium mb-0.5" style={{ color: 'var(--color-text-muted)' }}>
              Availability
            </dt>
            <dd>
              <VehicleStatusBadge status={vehicle.status} />
            </dd>
          </div>
          <Detail label="Under maintenance" value={vehicle.under_maintenance ? 'Yes' : 'No'} />
        </dl>
      </div>

      {/* ── Assignment card ──────────────────────────────────────────────── */}
      <div className="card mb-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider mb-4"
            style={{ color: 'var(--color-text-muted)' }}>
          Driver Assignment
        </h3>
        {vehicle.assigned_employee_detail ? (
          <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem 1.5rem' }}>
            <Detail label="Assigned driver" value={vehicle.assigned_driver} />
            <Detail label="Employee ID"     value={vehicle.assigned_employee_detail.employee_id} />
            <Detail label="Designation"
                    value={vehicle.assigned_employee_detail.designation}
                    style={{ textTransform: 'capitalize' }} />
            <Detail label="Employee ward"    value={vehicle.assigned_employee_detail.ward} />
          </dl>
        ) : (
          <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
            No driver assigned to this vehicle.
          </p>
        )}
      </div>

      {/* ── Record metadata ─────────────────────────────────────────────── */}
      <div className="card mb-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider mb-4"
            style={{ color: 'var(--color-text-muted)' }}>
          Record Metadata
        </h3>
        <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem 1.5rem' }}>
          <Detail label="Created"       value={formatDate(vehicle.created_at)} />
          <Detail label="Last updated"  value={formatDate(vehicle.updated_at)} />
        </dl>
      </div>

      {/* ── Deactivation ────────────────────────────────────────────────── */}
      {vehicle.is_active && (
        <div className="card" style={{ borderColor: '#fecaca' }}>
          <h3 className="text-sm font-semibold mb-2" style={{ color: 'var(--color-error)' }}>
            Deactivate Vehicle
          </h3>

          {!confirmingDeactivate ? (
            <>
              <p className="text-sm mb-3" style={{ color: 'var(--color-text-muted)' }}>
                Deactivating this vehicle will mark it as inactive. The record, its driver
                assignment and future operational history are preserved. The vehicle can be
                re-activated from the edit form.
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
                Deactivate Vehicle
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium mb-3" style={{ color: 'var(--color-text)' }}>
                Are you sure you want to deactivate <strong>{vehicle.registration_number}</strong>?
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

// ── Detail row helper (identical to EmployeeDetailPage) ──────────────────────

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
