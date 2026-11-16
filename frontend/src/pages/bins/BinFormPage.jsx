import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Loader2 } from 'lucide-react'

import { createBin, getBin, updateBin } from '../../services/binsApi'

/**
 * BinFormPage — shared create and edit form.
 *
 * Mode is detected from the URL:
 *   /dashboard/bins/new          → create mode  (binId param absent)
 *   /dashboard/bins/:binId/edit  → edit mode    (binId param present)
 *
 * Back navigation:
 *   Uses location.state.from (set by the calling page) or falls back to
 *   /dashboard/bins. Never uses navigate(-1) so there is always a safe target.
 *
 * Validation mirrors the backend serializer exactly. Client-side checks
 *   prevent obvious errors without a network round-trip; the backend remains
 *   the authoritative validator.
 */

const BIN_TYPES = [
  { value: 'general',   label: 'General'   },
  { value: 'recycling', label: 'Recycling' },
  { value: 'organic',   label: 'Organic'   },
  { value: 'hazardous', label: 'Hazardous' },
]

const EMPTY_FORM = {
  bin_id:            '',
  name:              '',
  bin_type:          '',
  capacity_litres:   '',
  latitude:          '',
  longitude:         '',
  ward:              '',
  installation_date: '',
  is_active:         true,
}

// Today's date in YYYY-MM-DD (used as max for the date input)
function todayISO() {
  return new Date().toISOString().split('T')[0]
}

export default function BinFormPage() {
  const { binId }    = useParams()
  const isEdit       = Boolean(binId)
  const navigate     = useNavigate()
  const location     = useLocation()
  const backTo       = location.state?.from ?? '/dashboard/bins'

  const [form,       setForm]       = useState(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState({})
  const [topError,   setTopError]   = useState('')
  const [loading,    setLoading]    = useState(isEdit)   // true on edit mount
  const [submitting, setSubmitting] = useState(false)

  // ── Load existing bin in edit mode ────────────────────────────────────────
  useEffect(() => {
    if (!isEdit) return
    let cancelled = false

    getBin(binId)
      .then(({ data }) => {
        if (cancelled) return
        setForm({
          bin_id:            data.bin_id,
          name:              data.name,
          bin_type:          data.bin_type,
          capacity_litres:   String(data.capacity_litres),
          latitude:          String(data.latitude),
          longitude:         String(data.longitude),
          ward:              data.ward,
          installation_date: data.installation_date,
          is_active:         data.is_active,
        })
      })
      .catch(() => {
        if (!cancelled) setTopError('Failed to load bin details.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [binId, isEdit])

  // ── Client-side validation ────────────────────────────────────────────────
  function validate() {
    const errors = {}

    if (!isEdit && !form.bin_id.trim())
      errors.bin_id = 'Bin ID is required.'
    if (!isEdit && form.bin_id.trim().length > 50)
      errors.bin_id = 'Bin ID must be 50 characters or fewer.'

    if (!form.name.trim())
      errors.name = 'Name is required.'
    if (form.name.trim().length > 100)
      errors.name = 'Name must be 100 characters or fewer.'

    if (!form.bin_type)
      errors.bin_type = 'Please select a bin type.'

    const cap = Number(form.capacity_litres)
    if (!form.capacity_litres || isNaN(cap) || cap < 1)
      errors.capacity_litres = 'Capacity must be at least 1 litre.'

    const lat = Number(form.latitude)
    if (form.latitude === '' || isNaN(lat) || lat < -90 || lat > 90)
      errors.latitude = 'Latitude must be between -90 and 90.'

    const lng = Number(form.longitude)
    if (form.longitude === '' || isNaN(lng) || lng < -180 || lng > 180)
      errors.longitude = 'Longitude must be between -180 and 180.'

    if (!form.ward.trim())
      errors.ward = 'Ward is required.'

    if (!form.installation_date)
      errors.installation_date = 'Installation date is required.'
    else if (form.installation_date > todayISO())
      errors.installation_date = 'Installation date cannot be in the future.'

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
      name:              form.name.trim(),
      bin_type:          form.bin_type,
      capacity_litres:   Number(form.capacity_litres),
      latitude:          form.latitude,
      longitude:         form.longitude,
      ward:              form.ward.trim(),
      installation_date: form.installation_date,
    }
    if (!isEdit) payload.bin_id = form.bin_id.trim()
    if (isEdit)  payload.is_active = form.is_active

    setSubmitting(true)
    try {
      if (isEdit) {
        await updateBin(binId, payload)
        // Return to whichever page triggered the edit
        navigate(backTo, { replace: true })
      } else {
        const { data } = await createBin(payload)
        // Go to detail page; forward the original back-destination
        navigate(`/dashboard/bins/${data.bin_id}`, {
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
    // Clear the field error as soon as the user edits
    if (fieldErrors[name]) setFieldErrors(prev => ({ ...prev, [name]: '' }))
  }

  // ── Shared style helpers (matches LoginPage patterns) ────────────────────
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
        <Loader2 size={20} className="animate-spin mr-2" /> Loading bin…
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* ── Page header ───────────────────────────────────────────────── */}
      <div className="mb-6">
        <Link
          to={backTo}
          className="text-sm"
          style={{ color: 'var(--color-secondary)' }}
        >
          ← {isEdit ? 'Back' : 'Back to bins'}
        </Link>
        <h2
          className="text-2xl font-bold tracking-tight mt-2"
          style={{ color: 'var(--color-primary)' }}
        >
          {isEdit ? `Edit ${binId}` : 'Register New Bin'}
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

            {/* Bin ID */}
            <Field
              label="Bin ID"
              hint={isEdit ? 'Cannot be changed after creation' : 'e.g. BIN-001'}
              error={fieldErrors.bin_id}
            >
              <input
                name="bin_id"
                value={form.bin_id}
                onChange={handleChange}
                disabled={isEdit}
                placeholder="BIN-001"
                style={isEdit ? inputDisabled : fieldStyle('bin_id')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'bin_id')}
                maxLength={50}
              />
            </Field>

            {/* Name */}
            <Field label="Name" error={fieldErrors.name}>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Main Street Bin"
                style={fieldStyle('name')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'name')}
                maxLength={100}
              />
            </Field>

            {/* Bin type */}
            <Field label="Bin type" error={fieldErrors.bin_type}>
              <select
                name="bin_type"
                value={form.bin_type}
                onChange={handleChange}
                style={fieldErrors.bin_type ? { ...inputError, cursor: 'pointer' } : { ...inputBase, cursor: 'pointer' }}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'bin_type')}
              >
                <option value="">Select type…</option>
                {BIN_TYPES.map(t => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </Field>

            {/* Capacity */}
            <Field label="Capacity (litres)" error={fieldErrors.capacity_litres}>
              <input
                name="capacity_litres"
                type="number"
                min={1}
                value={form.capacity_litres}
                onChange={handleChange}
                placeholder="120"
                style={fieldStyle('capacity_litres')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'capacity_litres')}
              />
            </Field>

            {/* Latitude */}
            <Field label="Latitude" hint="-90 to 90" error={fieldErrors.latitude}>
              <input
                name="latitude"
                type="number"
                step="0.000001"
                min={-90}
                max={90}
                value={form.latitude}
                onChange={handleChange}
                placeholder="19.076090"
                style={fieldStyle('latitude')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'latitude')}
              />
            </Field>

            {/* Longitude */}
            <Field label="Longitude" hint="-180 to 180" error={fieldErrors.longitude}>
              <input
                name="longitude"
                type="number"
                step="0.000001"
                min={-180}
                max={180}
                value={form.longitude}
                onChange={handleChange}
                placeholder="72.877426"
                style={fieldStyle('longitude')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'longitude')}
              />
            </Field>

            {/* Ward */}
            <Field label="Ward" error={fieldErrors.ward}>
              <input
                name="ward"
                value={form.ward}
                onChange={handleChange}
                placeholder="Ward 1"
                style={fieldStyle('ward')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'ward')}
                maxLength={100}
              />
            </Field>

            {/* Installation date */}
            <Field label="Installation date" error={fieldErrors.installation_date}>
              <input
                name="installation_date"
                type="date"
                max={todayISO()}
                value={form.installation_date}
                onChange={handleChange}
                style={fieldStyle('installation_date')}
                onFocus={onFocus}
                onBlur={e => onBlur(e, 'installation_date')}
              />
            </Field>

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
                      Uncheck to deactivate this bin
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
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Register bin'}
            </button>
            <Link
              to={backTo}
              className="text-sm"
              style={{ color: 'var(--color-text-muted)' }}
            >
              Cancel
            </Link>
          </div>
        </div>
      </form>
    </div>
  )
}

// ── Field wrapper ──────────────────────────────────────────────────────────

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
