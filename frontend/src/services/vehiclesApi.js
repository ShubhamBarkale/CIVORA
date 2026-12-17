/**
 * Vehicles API service — thin wrappers over the shared Axios instance.
 *
 * All authentication is handled transparently by the request interceptor
 * in api.js. Components never call api directly for vehicle operations.
 *
 * Endpoints:
 *   GET    /api/vehicles/                                list (paginated, filterable)
 *   POST   /api/vehicles/                                create
 *   GET    /api/vehicles/{registration_number}/          retrieve detail
 *   PATCH  /api/vehicles/{registration_number}/           partial update
 *
 * registration_number may contain spaces (canonical upper-case form), so
 * every URL path interpolation percent-encodes it.
 */

import api from './api'

/** Percent-encode a registration number for safe use in a URL path segment. */
const regPath = (registrationNumber) => encodeURIComponent(registrationNumber)

/**
 * List vehicles with optional filters and pagination.
 * @param {Object} params - { search, vehicle_type, ward, availability,
 *                             is_active, page }
 */
export const getVehicles = (params = {}) => {
  // Strip empty strings so the backend doesn't receive ?search=&ward=
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  )
  return api.get('/api/vehicles/', { params: clean })
}

/** Register a new vehicle. */
export const createVehicle = (data) => api.post('/api/vehicles/', data)

/** Retrieve a single vehicle's full detail including assignment + dates. */
export const getVehicle = (registrationNumber) =>
  api.get(`/api/vehicles/${regPath(registrationNumber)}/`)

/**
 * Partially update a vehicle.
 * registration_number in data is silently preserved by the backend —
 * only send changed fields.
 */
export const updateVehicle = (registrationNumber, data) =>
  api.patch(`/api/vehicles/${regPath(registrationNumber)}/`, data)
