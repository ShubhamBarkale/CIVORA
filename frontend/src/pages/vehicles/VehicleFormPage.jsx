import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Loader2 } from 'lucide-react'

import { createVehicle, getVehicle, updateVehicle } from '../../services/vehiclesApi'
import { getEmployees }                   from '../../services/employeesApi'
import { getWards }                        from '../../services/binsApi'

/**
 * VehicleFormPage — shared create and edit form, cloned from EmployeeFormPage.
 *
 * Mode is detected from the URL:
 *   /dashboard/vehicles/new                          → create mode
 *   /dashboard/vehicles/:registrationNumber/edit      → edit mode
 *
 * Back navigation uses location.state.from or falls back to /dashboard/vehicles.
 * Client-side validation mirrors the backend serializer; the backend remains
 * the authoritative validator (notably for assignment rules).
 *
 * Driver selector: a debounced search input plus a select populated by walking
 * EVERY page of GET /api/employees/?search=…&is_active=true (20 records per
 * page), so employees beyond the first page are never silently omitted.
 * In edit mode the currently assigned driver is injected as an extra option
 * (marked "inactive" when the backend flagged driver_inactive) so the prefill
 * always renders and reassignment is the visible remedy — never a silent clear.
 */

const VEHICLE_TYPES = [
  { value: 'pickup',     label: 'Pickup'     },
  { value: 'tipper',     label: 'Tipper'     },
  { value: 'compactor',  label: 'Compactor'  },
  { value: 'mini_truck', label: 'Mini Truck' },
]

const EMPTY_FORM = {
  registration_number: '',
  vehicle_type:        '',
  ward:                '',
  capacity_kg:         '',
  assigned_employee:   '',
  under_maintenance:   false,
  is_active:           true,
  insurance_expiry_date: '',
  fitness_expiry_date:   '',
}

// Guard against a pathological loop; ~1000 active employees at 20/page.
const DRIVER_PAGE_CAP = 50

function todayISO() {
  return new Date().toISOString().split('T')[0]
}

export default function VehicleFormPage() {
  const { registrationNumber } = useParams()
  const isEdit  = Boolean(registrationNumber)
  const navigate = useNavigate()
  const location = useLocation()
  const backTo   = location.state?.from ?? '/dashboard/vehicles'

  const [form,        setForm]        = useState(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState({})
  const [topError,    setTopError]    = useState('')
  const [loading,     setLoading]     = useState(isEdit)
  const [submitting,  setSubmitting]  = useState(false)

  const [wardOptions, setWardOptions] = useState([])

  // ── Driver selector state ─────────────────────────────────────────────────
  const [driverSearch,     setDriverSearch]     = useState('')
  const [driverOptions,    setDriverOptions]    = useState([])
  const [driversLoading,   setDriversLoading]   = useState(true)
  const [assignedInactive, setAssignedInactive]  = useState(null) // detail block for an inactive assigned driver

  // ── Load existing vehicle in edit mode ───────────────────────────────────
  useEffect(() => {
    if (!isEdit) return
    let cancelled = false

    getVehicle(registrationNumber)
      .then(({ data }) => {
        if (cancelled) return
        setForm({
          registration_number:   data.registration_number,
          vehicle_type:          data.vehicle_type,
          ward:                  data.ward,
          capacity_kg:           data.capacity_kg != null ? String(data.capacity_kg) : '',
          assigned_employee:     data.assigned_employee ?? '',
          under_maintenance:     data.under_maintenance,
          is_active:             data.is_active,
          insurance_expiry_date: data.insurance_expiry_date ?? '',
          fitness_expiry_date:   data.fitness_expiry_date ?? '',
        })
        if (data.driver_inactive && data.assigned_employee_detail) {
          setAssignedInactive({
            employee_id: data.assigned_employee_detail.employee_id,
            label: `${data.assigned_employee_detail.employee_id} — `
                 + `${data.assigned_employee_detail.first_name} `
                 + `${data.assigned_employee_detail.last_name} (inactive)`,
          })
        }
      })
      .catch(() => {
        if (!cancelled) setTopError('Failed to load vehicle details.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [registrationNumber, isEdit])

  // ── Ward suggestions once on mount ────────────────────────────────────────
  useEffect(() => {
    getWards()
      .then(({ data }) => setWardOptions(data))
      .catch(() => setWardOptions([]))
  }, [])

  // ── Debounce: driver search → fetch after 300 ms ──────────────────────────
  useEffect(() => {
    const id = setTimeout(() => {
      let cancelled = false
      setDriversLoading(true)

      // Walk every page of active employees matching the search term.
      // data.next is null on the final page; PAGE_CAP is a loop guard only.
      (async () => {
        const results = []
        try {
          let page = 1
          while (page <= DRIVER_PAGE_CAP) {
            const { data } = await getEmployees({
              search: driverSearch, is_active: 'true', page,
            })
            if (cancelled) return
            results.push(...data.results)
            if (!data.next) break
            page += 1
          }
          if (!cancelled) setDriverOptions(results)
        } catch {
          if (!cancelled) setDriverOptions([])
        } finally {
          if (!cancelled) setDriversLoading(false)
        }
      })()

      return () => { cancelled = true }
    }, 300)

    return () => clearTimeout(id)
  }, [driverSearch])

  // ── Client-side validation (mirrors backend serializer) ────────────────────
  function validate() {
    const errors = {}

    if (!isEdit && !form.registration_number.trim())
      errors.registration_number = 'Registration number is required.'
    if (form.registration_number.includes('/'))
      errors.registration_number = "Registration number cannot contain '/'."

    if (!form.vehicle_type)
      errors.vehicle_type = 'Please select a vehicle type.'

    if (!form.ward.trim())
      errors.ward = 'Ward is required.'

    const cap = Number(form.capacity_kg)
    if (form.capacity_kg !== '' && (isNaN(cap) || cap < 1))
      errors.capacity_kg = 'Capacity must be at least 1 kg.'

    return errors
  }

  function applyServerErrors(data) {
    const errors = {}
    let   top    = ''

    Object.entries(data).forEach(([key, messages]) => {
      const msg = Array.isArray(messages) ? messages[0] : String(messages)
      if (key === 'non_field_errors' || key === 'detail')
        top = msg
      else
        errors[key] = msg
    })

    setFieldErrors(errors)
    setTopError(top)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFieldErrors({})
    setTopError('')

    const errors = validate()
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    const payload = {
      vehicle_type:          form.vehicle_type,
      ward:                  form.ward.trim(),
      capacity_kg:           form.capacity_kg !== '' ? Number(form.capacity_kg) : null,
      assigned_employee:     form.assigned_employee || null,
      insurance_expiry_date: form.insurance_expiry_date || null,
      fitness_expiry_date:   form.fitness_expiry_date || null,
    }
    if (!isEdit) payload.registration_number = form.registration_number.trim()
    if (isEdit) {
      payload.under_maintenance = form.under_maintenance
      payload.is_active          = form.is_active
    }

    setSubmitting(true)
    try {
      if (isEdit) {
        await updateVehicle(registrationNumber, payload)
        navigate(backTo, { replace: true })
      } else {
        const { data } = await createVehicle(payload)
        navigate(`/dashboard/vehicles/${encodeURIComponent(data.registration_number)}`, {
          state: { from: backTo },
          replace: true,
        })
      }
    } catch (err) {
      const data = err?.response?.data
      if (data && typeof data === 'object') {
        applyServerErrors(data)
      } else {
        setTopError('An unexpected error occurred. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  function handleChange(e) {
    const { name, value, type, checked } = e.target
    setForm(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
    if (fieldErrors[name]) setFieldErrors(prev => ({ ...prev, [name]: '' }))
  }

  // ── Shared style helpers (matches EmployeeFormPage patterns) ──────────────
  const inputBase = {
    width:           '100%',
    border:          '1px solid var(--color-border)',
    backgroundColor: 'var(--color-surface)',
    color:           'var(--color-text)',
    borderRadius:    'var(--radius-md)',
    padding:         '0.5rem 0.75rem',
    fontSize:        '0.875rem',
    outline:         'none',
  }
  const inputError = { ...inputBase, borderColor: 'var(--color-error)' }
  const inputDisabled = { ...inputBase, backgroundColor: 'var(--color-bg)', color: 'var(--color-text-muted)', cursor: 'not-allowed' }

  function fieldStyle(name) {
    return fieldErrors[name] ? inputError : inputBase
  }

  function onFocus(e)  { if (!e.target.disabled) e.target.style.borderColor = 'var(--color-secondary)' }
  function onBlur(e, name) {
    e.target.style.borderColor = fieldErrors[name] ? 'var(--color-error)' : 'var(--color-border)'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20" style={{ color: 'var(--color-text-muted)' }}>
        <Loader2 size={20} className="animate-spin mr-2" /> Loading vehicle…
      </div>
    )
  }

  // Driver options = fetched active employees, plus the currently assigned
  // (possibly inactive) driver when it is not among them, so the prefill
  // always renders and clearing remains an explicit choice.
  const assignedInOptions = driverOptions.some(d => d.employee_id === form.assigned_employee)
  const showInactiveOption = isEdit && assignedInactive
    && form.assigned_employee === assignedInactive.employee_id
    && !assignedInOptions

  return (
    <div className="max-w-2xl mx-auto">
      {/* ── Page header ───────────────────────────────────────────────── */}
      <div className="mb-6">
        <Link to={backTo} className="text-sm" style={{ color: 'var(--color-secondary)' }}>
          ← {isEdit ? 'Back' : 'Back to vehicles'}
        </Link>
        <h2
          className="text-2xl font-bold tracking-tight mt-2"
          style={{ color: 'var(--color-primary)' }}
        >
          {isEdit ? `Edit ${registrationNumber}` : 'Register New Vehicle'}
        </h2>
      </div>

      {/* ── Top error ─────────────────────────────────────────────────── */}
      {topError && (
        <div
          className="text-sm rounded-md px-3 py-2 mb-5"
          style={{
            backgroundColor: '#fef2f2',
            color:           'var(--color-error)',
            border:          '1px solid #fecaca',
          }}
          role="alert"
        >
          {topError}
        </div>
      )}

      {/* ── Form ──────────────────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} noValidate>
        <div className="card">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>

            {/* Registration number */}
            <Field
              label="Registration number"
              hint={isEdit ? 'Cannot be changed after creation' : 'e.g. MH15 AB 1234'}
              error={fieldErrors.registration_number}
            >
              <input
                name="registration_number"
                value={form.registration_number}
                onChange={handleChange}
                disabled={isEdit}
                placeholder="MH15 AB 1234"
                style={isEdit ? inputDisabled : fieldStyle('registration_number')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'registration_number')}
                maxLength={20}
              />
            </Field>

            {/* Vehicle type */}
            <Field label="Vehicle type" error={fieldErrors.vehicle_type}>
              <select
                name="vehicle_type"
                value={form.vehicle_type}
                onChange={handleChange}
                style={fieldErrors.vehicle_type ? { ...inputError, cursor: 'pointer' } : { ...inputBase, cursor: 'pointer' }}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'vehicle_type')}
              >
                <option value="">Select type…</option>
                {VEHICLE_TYPES.map(t => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </Field>

            {/* Capacity */}
            <Field label="Capacity (kg)" hint="optional" error={fieldErrors.capacity_kg}>
              <input
                name="capacity_kg"
                type="number"
                min={1}
                value={form.capacity_kg}
                onChange={handleChange}
                placeholder="5000"
                style={fieldStyle('capacity_kg')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'capacity_kg')}
              />
            </Field>

            {/* Ward — free entry with suggestions from the bins wards API */}
            <Field label="Ward" hint="suggestions from existing bin wards" error={fieldErrors.ward}>
              <input
                name="ward"
                list="vehicle-ward-options"
                value={form.ward}
                onChange={handleChange}
                placeholder="Nashik CBS"
                style={fieldStyle('ward')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'ward')}
                maxLength={100}
              />
              <datalist id="vehicle-ward-options">
                {wardOptions.map(w => (
                  <option key={w} value={w} />
                ))}
              </datalist>
            </Field>

            {/* Driver selector — spans both columns */}
            <div style={{ gridColumn: 'span 2' }}>
              <Field label="Assigned driver" hint="active employees only" error={fieldErrors.assigned_employee}>
                <input
                  type="text"
                  placeholder="Search employees by ID or name…"
                  value={driverSearch}
                  onChange={e => setDriverSearch(e.target.value)}
                  style={{ ...inputBase, marginBottom: '0.5rem' }}
                  aria-label="Search employees to assign as driver"
                />
                <select
                  name="assigned_employee"
                  value={form.assigned_employee}
                  onChange={handleChange}
                  disabled={driversLoading}
                  style={{ ...fieldStyle('assigned_employee'), cursor: 'pointer', opacity: driversLoading ? 0.6 : 1 }}
                >
                  <option value="">No driver assigned</option>
                  {showInactiveOption && (
                    <option value={assignedInactive.employee_id}>
                      {assignedInactive.label}
                    </option>
                  )}
                  {driverOptions.map(d => (
                    <option key={d.employee_id} value={d.employee_id}>
                      {d.employee_id} — {d.first_name} {d.last_name}
                    </option>
                  ))}
                  {!driversLoading && driverOptions.length === 0 && !showInactiveOption && (
                    <option value="" disabled>
                      No active employees match this search
                    </option>
                  )}
                </select>
                {driversLoading && (
                  <p className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
                    Loading employees…
                  </p>
                )}
              </Field>
            </div>

            {/* Insurance expiry */}
            <Field label="Insurance expiry" hint="optional" error={fieldErrors.insurance_expiry_date}>
              <input
                name="insurance_expiry_date"
                type="date"
                value={form.insurance_expiry_date}
                onChange={handleChange}
                style={fieldStyle('insurance_expiry_date')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'insurance_expiry_date')}
              />
            </Field>

            {/* Fitness expiry */}
            <Field label="Fitness expiry" hint="optional" error={fieldErrors.fitness_expiry_date}>
              <input
                name="fitness_expiry_date"
                type="date"
                value={form.fitness_expiry_date}
                onChange={handleChange}
                style={fieldStyle('fitness_expiry_date')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'fitness_expiry_date')}
              />
            </Field>

            {/* Maintenance flag (edit only) */}
            {isEdit && (
              <div style={{ gridColumn: 'span 2' }}>
                <label
                  className="flex items-center gap-2 text-sm"
                  style={{ color: 'var(--color-text)', cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    name="under_maintenance"
                    checked={form.under_maintenance}
                    onChange={handleChange}
                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--color-primary)' }}
                  />
                  <span>
                    <span style={{ fontWeight: 500 }}>Under maintenance</span>
                    <span style={{ color: 'var(--color-text-muted)', marginLeft: '0.5rem' }}>
                      Checked vehicles show as unavailable for assignment duty
                    </span>
                  </span>
                </label>
              </div>
            )}

            {/* Active status (edit only) */}
            {isEdit && (
              <div style={{ gridColumn: 'span 2' }}>
                <label
                  className="flex items-center gap-2 text-sm"
                  style={{ color: 'var(--color-text)', cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={form.is_active}
                    onChange={handleChange}
                    style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: 'var(--color-primary)' }}
                  />
                  <span>
                    <span style={{ fontWeight: 500 }}>Active</span>
                    <span style={{ color: 'var(--color-text-muted)', marginLeft: '0.5rem' }}>
                      Uncheck to deactivate this vehicle
                    </span>
                  </span>
                </label>
              </div>
            )}

          </div>

          {/* ── Actions ─────────────────────────────────────────────── */}
          <div className="flex items-center gap-3 mt-6" style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1.25rem' }}>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary"
              style={{ opacity: submitting ? 0.6 : 1 }}
            >
              {submitting && <Loader2 size={14} className="animate-spin" />}
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Register vehicle'}
            </button>
            <Link to={backTo} className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
              Cancel
            </Link>
          </div>
        </div>
      </form>
    </div>
  )
}

// ── Field wrapper (identical to EmployeeFormPage) ────────────────────────────

function Field({ label, hint, error, children }) {
  return (
    <div>
      <label
        className="block text-sm font-medium mb-1"
        style={{ color: 'var(--color-text)' }}
      >
        {label}
        {hint && (
          <span style={{ color: 'var(--color-text-muted)', fontWeight: 400, marginLeft: '0.375rem' }}>
            ({hint})
          </span>
        )}
      </label>
      {children}
      {error && (
        <p className="text-xs mt-1" style={{ color: 'var(--color-error)' }} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
