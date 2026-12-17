/**
 * Bins API service — thin wrappers over the shared Axios instance.
 *
 * All authentication is handled transparently by the request interceptor
 * in api.js. Components never call api directly for bin operations.
 *
 * Endpoints:
 *   GET    /api/bins/                    list (paginated, filterable)
 *   POST   /api/bins/                    create
 *   GET    /api/bins/{bin_id}/           retrieve detail + 10 recent readings
 *   PATCH  /api/bins/{bin_id}/           partial update
 *   GET    /api/bins/{bin_id}/readings/  paginated reading history
 *   POST   /api/bins/{bin_id}/readings/  submit a fill-level reading
 *   GET    /api/bins/summary/            aggregated counts by status
 */

import api from './api'

/**
 * List bins with optional filters and pagination.
 * @param {Object} params - { search, ward, bin_type, status, is_active, page }
 *   Axios omits keys whose value is '' or undefined, so callers can pass
 *   the full filter object without manually stripping empty values.
 */
export const getBins = (params = {}) => {
  // Strip empty strings so the backend doesn't receive ?search=&ward=
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  )
  return api.get('/api/bins/', { params: clean })
}

/** Retrieve a single bin's full detail including 10 recent readings. */
export const getBin = (binId) => api.get(`/api/bins/${binId}/`)

/** Register a new bin. */
export const createBin = (data) => api.post('/api/bins/', data)

/**
 * Partially update a bin.
 * bin_id in data is silently preserved by the backend — only send changed fields.
 */
export const updateBin = (binId, data) => api.patch(`/api/bins/${binId}/`, data)

/** List paginated reading history for a bin. */
export const getReadings = (binId, params = {}) =>
  api.get(`/api/bins/${binId}/readings/`, { params })

/** Submit a fill-level reading for a bin. */
export const addReading = (binId, data) =>
  api.post(`/api/bins/${binId}/readings/`, data)

/**
 * Fetch all bins with GPS coordinates for map rendering.
 * Returns a flat (non-paginated) list including inactive bins.
 * Corresponds to GET /api/bins/geo/
 */
export const getBinsGeo = () => api.get('/api/bins/geo/')

/**
 * Fetch the sorted, deduplicated list of ward names.
 * Deduplication is case-insensitive on the backend, so "Ward 1" and "ward 1"
 * return as a single entry. Returns a flat array of strings.
 * Corresponds to GET /api/bins/wards/
 */
export const getWards = () => api.get('/api/bins/wards/')

/**
 * Fetch aggregated bin counts by status for the dashboard.
 * Returns { total, normal, high, critical, offline, inactive } — every
 * number comes from the database; nothing is derived client-side.
 * Corresponds to GET /api/bins/summary/
 */
export const getBinsSummary = () => api.get('/api/bins/summary/')
