import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Loader2, Pencil } from 'lucide-react'

import { getEmployee, updateEmployee } from '../../services/employeesApi'
import EmployeeStatusBadge from '../../components/employees/EmployeeStatusBadge'
import { formatDate, formatDateOnly } from '../../utils/formatDate'

/**
 * EmployeeDetailPage — full detail view for a single employee, cloned from
 * BinDetailPage. Back navigation uses location.state.from (set by the list
 * or form page) or falls back to /dashboard/employees. Deactivation uses the
 * same two-step inline confirmation to prevent accidents; re-activation is
 * done from the edit form.
 */

export default function EmployeeDetailPage() {
  const { employeeId } = useParams()
  const location      = useLocation()
  const backTo        = location.state?.from ?? '/dashboard/employees'

  const [employee,        setEmployee]        = useState(null)
  const [loading,         setLoading]         = useState(true)
  const [error,           setError]           = useState('')
  const [confirmingDeactivate, setConfirmingDeactivate] = useState(false)
  const [deactivating,          setDeactivating]        = useState(false)
  const [deactivateError,      setDeactivateError]     = useState('')

  function fetchEmployee() {
    setLoading(true)
    setError('')
    getEmployee(employeeId)
      .then(({ data }) => setEmployee(data))
      .catch(() => setError('Failed to load employee details. Please try again.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchEmployee()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId])

  async function handleDeactivate() {
    setDeactivating(true)
    setDeactivateError('')
    try {
      await updateEmployee(employeeId, { is_active: false })
      setConfirmingDeactivate(false)
      fetchEmployee()   // re-fetch to show updated status
    } catch (err) {
      const msg = err?.response?.data?.detail ?? 'Failed to deactivate employee.'
      setDeactivateError(msg)
    } finally {
      setDeactivating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20" style={{ color: 'var(--color-text-muted)' }}>
        <Loader2 size={20} className="animate-spin mr-2" />
        Loading employee details…
      </div>
    )
  }

  if (error || !employee) {
    return (
      <div className="max-w-2xl mx-auto">
        <Link to={backTo} className="text-sm" style={{ color: 'var(--color-secondary)' }}>
          ← Back to employees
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
          {error || 'Employee not found.'}
        </div>
      </div>
    )
  }

  const editState = { from: backTo }

  return (
    <div className="max-w-3xl mx-auto">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <Link to={backTo} className="text-sm" style={{ color: 'var(--color-secondary)' }}>
            ← Back to employees
          </Link>
          <h2
            className="text-2xl font-bold tracking-tight mt-2"
            style={{ color: 'var(--color-primary)' }}
          >
            {employee.employee_id}
          </h2>
          <p className="text-sm mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
            {employee.first_name} {employee.last_name}
          </p>
        </div>
        <Link
          to={`/dashboard/employees/${employee.employee_id}/edit`}
          state={editState}
          className="btn-primary"
        >
          <Pencil size={14} />
          Edit Employee
        </Link>
      </div>

      {/* ── Info card ──────────────────────────────────────────────────── */}
      <div className="card mb-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider mb-4"
            style={{ color: 'var(--color-text-muted)' }}>
          Employee Information
        </h3>
        <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem 1.5rem' }}>
          <Detail label="Employee ID" value={employee.employee_id} />
          <Detail label="Full name"   value={`${employee.first_name} ${employee.last_name}`} />
          <Detail label="Designation" value={employee.designation} style={{ textTransform: 'capitalize' }} />
          <Detail label="Ward"        value={employee.ward} />
          <Detail label="Joined"      value={formatDateOnly(employee.date_joined)} />
          <div>
            <dt className="text-xs font-medium mb-0.5" style={{ color: 'var(--color-text-muted)' }}>
              Employment status
            </dt>
            <dd>
              <EmployeeStatusBadge status={employee.status} />
            </dd>
          </div>
        </dl>
      </div>

      {/* ── Contact card — detail endpoint only ────────────────────────── */}
      <div className="card mb-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider mb-4"
            style={{ color: 'var(--color-text-muted)' }}>
          Contact Details
        </h3>
        <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem 1.5rem' }}>
          <Detail label="Phone" value={employee.phone} />
          <Detail label="Email" value={employee.email} />
        </dl>
        <div className="mt-4">
          <Detail label="Address" value={employee.address} />
        </div>
      </div>

      {/* ── Record metadata ─────────────────────────────────────────────── */}
      <div className="card mb-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider mb-4"
            style={{ color: 'var(--color-text-muted)' }}>
          Record Metadata
        </h3>
        <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem 1.5rem' }}>
          <Detail label="Created" value={formatDate(employee.created_at)} />
          <Detail label="Last updated" value={formatDate(employee.updated_at)} />
        </dl>
      </div>

      {/* ── Deactivation ────────────────────────────────────────────────── */}
      {employee.is_active && (
        <div className="card" style={{ borderColor: '#fecaca' }}>
          <h3 className="text-sm font-semibold mb-2" style={{ color: 'var(--color-error)' }}>
            Deactivate Employee
          </h3>

          {!confirmingDeactivate ? (
            <>
              <p className="text-sm mb-3" style={{ color: 'var(--color-text-muted)' }}>
                Deactivating this employee will mark them as inactive. The record and its
                future operational history are preserved. The employee can be re-activated
                from the edit form.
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
                Deactivate Employee
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium mb-3" style={{ color: 'var(--color-text)' }}>
                Are you sure you want to deactivate <strong>{employee.employee_id}</strong>?
                This will mark them as inactive immediately.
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

// ── Detail row helper (identical to BinDetailPage) ──────────────────────────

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
