/**
 * Employees API service — thin wrappers over the shared Axios instance.
 *
 * All authentication is handled transparently by the request interceptor
 * in api.js. Components never call api directly for employee operations.
 *
 * Endpoints:
 *   GET    /api/employees/                      list (paginated, filterable)
 *   POST   /api/employees/                      create
 *   GET    /api/employees/{employee_id}/        retrieve detail
 *   PATCH  /api/employees/{employee_id}/        partial update
 */

import api from './api'

/**
 * List employees with optional filters and pagination.
 * @param {Object} params - { search, ward, designation, is_active, page }
 */
export const getEmployees = (params = {}) => {
  // Strip empty strings so the backend doesn't receive ?search=&ward=
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  )
  return api.get('/api/employees/', { params: clean })
}

/** Register a new employee. */
export const createEmployee = (data) => api.post('/api/employees/', data)

/** Retrieve a single employee's full detail including contact fields. */
export const getEmployee = (employeeId) => api.get(`/api/employees/${employeeId}/`)

/**
 * Partially update an employee.
 * employee_id in data is silently preserved by the backend — only send changed fields.
 */
export const updateEmployee = (employeeId, data) =>
  api.patch(`/api/employees/${employeeId}/`, data)
