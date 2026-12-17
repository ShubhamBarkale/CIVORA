import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Loader2 } from 'lucide-react'

import { createEmployee, getEmployee, updateEmployee } from '../../services/employeesApi'
import { getWards } from '../../services/binsApi'

/**
 * EmployeeFormPage — shared create and edit form, cloned from BinFormPage.
 *
 * Mode is detected from the URL:
 *   /dashboard/employees/new                    → create mode
 *   /dashboard/employees/:employeeId/edit       → edit mode
 *
 * Back navigation uses location.state.from (set by the calling page) or falls
 * back to /dashboard/employees. Client-side validation mirrors the backend
 * serializer; the backend remains the authoritative validator.
 *
 * Ward entry uses an <input> with a <datalist> fed by the bins wards API:
 * suggestions come from existing wards, but any typed value is accepted so a
 * ward that has employees but no bins yet can still be entered safely.
 */

const DESIGNATIONS = [
  { value: 'driver',     label: 'Driver'     },
  { value: 'collector',  label: 'Collector'  },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'technician', label: 'Technician' },
]

const EMPTY_FORM = {
  employee_id: '',
  first_name:  '',
  last_name:   '',
  email:       '',
  phone:       '',
  address:     '',
  designation: '',
  ward:        '',
  date_joined: '',
  is_active:   true,
}

// Mirrors the backend phone regex: 7–15 digits, optional leading '+'
const PHONE_RE = /^\+?[\d\s\-]{7,20}$/

function todayISO() {
  return new Date().toISOString().split('T')[0]
}

export default function EmployeeFormPage() {
  const { employeeId } = useParams()
  const isEdit        = Boolean(employeeId)
  const navigate      = useNavigate()
  const location      = useLocation()
  const backTo        = location.state?.from ?? '/dashboard/employees'

  const [form,         setForm]         = useState(EMPTY_FORM)
  const [fieldErrors,  setFieldErrors]  = useState({})
  const [topError,     setTopError]     = useState('')
  const [loading,      setLoading]      = useState(isEdit)
  const [submitting,   setSubmitting]   = useState(false)
  const [wardOptions,  setWardOptions]  = useState([])

  // Ward suggestions once on mount; failure degrades to no suggestions.
  useEffect(() => {
    getWards()
      .then(({ data }) => setWardOptions(data))
      .catch(() => setWardOptions([]))
  }, [])

  // ── Load existing employee in edit mode ───────────────────────────────────
  useEffect(() => {
    if (!isEdit) return
    let cancelled = false

    getEmployee(employeeId)
      .then(({ data }) => {
        if (cancelled) return
        setForm({
          employee_id: data.employee_id,
          first_name:  data.first_name,
          last_name:   data.last_name,
          email:       data.email ?? '',
          phone:       data.phone,
          address:     data.address ?? '',
          designation: data.designation,
          ward:        data.ward,
          date_joined: data.date_joined,
          is_active:   data.is_active,
        })
      })
      .catch(() => {
        if (!cancelled) setTopError('Failed to load employee details.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [employeeId, isEdit])

  // ── Client-side validation (mirrors backend serializer) ────────────────────
  function validate() {
    const errors = {}

    if (!isEdit && !form.employee_id.trim())
      errors.employee_id = 'Employee ID is required.'
    if (!isEdit && form.employee_id.trim().length > 50)
      errors.employee_id = 'Employee ID must be 50 characters or fewer.'

    if (!form.first_name.trim())
      errors.first_name = 'First name is required.'
    if (form.first_name.trim().length > 100)
      errors.first_name = 'First name must be 100 characters or fewer.'

    if (!form.last_name.trim())
      errors.last_name = 'Last name is required.'
    if (form.last_name.trim().length > 100)
      errors.last_name = 'Last name must be 100 characters or fewer.'

    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      errors.email = 'Enter a valid email address.'

    if (!form.phone.trim())
      errors.phone = 'Phone number is required.'
    else if (!PHONE_RE.test(form.phone.trim()))
      errors.phone = 'Phone must contain 7–15 digits, optionally starting with "+".'

    if (!form.designation)
      errors.designation = 'Please select a designation.'

    if (!form.ward.trim())
      errors.ward = 'Ward is required.'

    if (!form.date_joined)
      errors.date_joined = 'Joining date is required.'
    else if (form.date_joined > todayISO())
      errors.date_joined = 'Joining date cannot be in the future.'

    return errors
  }

  // ── Map backend field errors onto the form ────────────────────────────────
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

  // ── Submit ────────────────────────────────────────────────────────────────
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
      first_name:  form.first_name.trim(),
      last_name:   form.last_name.trim(),
      email:       form.email.trim() || null,
      phone:       form.phone.trim(),
      address:     form.address.trim(),
      designation: form.designation,
      ward:        form.ward.trim(),
      date_joined: form.date_joined,
    }
    if (!isEdit) payload.employee_id = form.employee_id.trim()
    if (isEdit)  payload.is_active   = form.is_active

    setSubmitting(true)
    try {
      if (isEdit) {
        await updateEmployee(employeeId, payload)
        navigate(backTo, { replace: true })
      } else {
        const { data } = await createEmployee(payload)
        navigate(`/dashboard/employees/${data.employee_id}`, {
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

  // ── Shared style helpers (matches BinFormPage patterns) ───────────────────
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
        <Loader2 size={20} className="animate-spin mr-2" /> Loading employee…
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* ── Page header ───────────────────────────────────────────────── */}
      <div className="mb-6">
        <Link to={backTo} className="text-sm" style={{ color: 'var(--color-secondary)' }}>
          ← {isEdit ? 'Back' : 'Back to employees'}
        </Link>
        <h2
          className="text-2xl font-bold tracking-tight mt-2"
          style={{ color: 'var(--color-primary)' }}
        >
          {isEdit ? `Edit ${employeeId}` : 'Register New Employee'}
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

            {/* Employee ID */}
            <Field
              label="Employee ID"
              hint={isEdit ? 'Cannot be changed after creation' : 'e.g. EMP-001'}
              error={fieldErrors.employee_id}
            >
              <input
                name="employee_id"
                value={form.employee_id}
                onChange={handleChange}
                disabled={isEdit}
                placeholder="EMP-001"
                style={isEdit ? inputDisabled : fieldStyle('employee_id')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'employee_id')}
                maxLength={50}
              />
            </Field>

            {/* Designation */}
            <Field label="Designation" error={fieldErrors.designation}>
              <select
                name="designation"
                value={form.designation}
                onChange={handleChange}
                style={fieldErrors.designation ? { ...inputError, cursor: 'pointer' } : { ...inputBase, cursor: 'pointer' }}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'designation')}
              >
                <option value="">Select designation…</option>
                {DESIGNATIONS.map(d => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
              </select>
            </Field>

            {/* First name */}
            <Field label="First name" error={fieldErrors.first_name}>
              <input
                name="first_name"
                value={form.first_name}
                onChange={handleChange}
                placeholder="Ravi"
                style={fieldStyle('first_name')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'first_name')}
                maxLength={100}
              />
            </Field>

            {/* Last name */}
            <Field label="Last name" error={fieldErrors.last_name}>
              <input
                name="last_name"
                value={form.last_name}
                onChange={handleChange}
                placeholder="Patil"
                style={fieldStyle('last_name')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'last_name')}
                maxLength={100}
              />
            </Field>

            {/* Email (optional) */}
            <Field label="Email" hint="optional" error={fieldErrors.email}>
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="name@example.com"
                style={fieldStyle('email')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'email')}
              />
            </Field>

            {/* Phone */}
            <Field label="Phone" error={fieldErrors.phone}>
              <input
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="9876543210"
                style={fieldStyle('phone')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'phone')}
                maxLength={20}
              />
            </Field>

            {/* Ward — free entry with suggestions from the bins wards API */}
            <Field label="Ward" hint="suggestions from existing bin wards" error={fieldErrors.ward}>
              <input
                name="ward"
                list="employee-ward-options"
                value={form.ward}
                onChange={handleChange}
                placeholder="Nashik CBS"
                style={fieldStyle('ward')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'ward')}
                maxLength={100}
              />
              <datalist id="employee-ward-options">
                {wardOptions.map(w => (
                  <option key={w} value={w} />
                ))}
              </datalist>
            </Field>

            {/* Joining date */}
            <Field label="Joining date" error={fieldErrors.date_joined}>
              <input
                name="date_joined"
                type="date"
                max={todayISO()}
                value={form.date_joined}
                onChange={handleChange}
                style={fieldStyle('date_joined')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'date_joined')}
              />
            </Field>

            {/* Address — spans both columns */}
            <div style={{ gridColumn: 'span 2' }}>
              <Field label="Address" hint="optional" error={fieldErrors.address}>
                <textarea
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  placeholder="Street, area, city"
                  rows={3}
                  style={{ ...fieldStyle('address'), resize: 'vertical' }}
                  onFocus={onFocus}
                  onBlur={e => onBlur(e, 'address')}
                />
              </Field>
            </div>

            {/* Active (edit only) */}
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
                      Uncheck to deactivate this employee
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
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Register employee'}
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

// ── Field wrapper (identical to BinFormPage) ────────────────────────────────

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
