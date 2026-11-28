import axios from 'axios'

const API_BASE_URL = '/api'

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
})

// Request interceptor: attach JWT token from localStorage
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('ems_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor: handle 401 Unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token and user info
      localStorage.removeItem('ems_token')
      localStorage.removeItem('ems_user')

      // Only redirect if currently on a staff route and not already on login
      if (
        window.location.pathname.startsWith('/staff') &&
        window.location.pathname !== '/staff/login'
      ) {
        window.location.href = '/staff/login?expired=1'
      }
    }
    return Promise.reject(error)
  }
)

/* ==========================================================================
   PUBLIC API ENDPOINTS
   ========================================================================== */

export const getEvents = async (params = {}) => {
  const response = await api.get('/events', { params })
  return response.data
}

export const getEvent = async (id) => {
  const response = await api.get(`/events/${id}`)
  return response.data
}

export const registerForEvent = async (id, data) => {
  const response = await api.post(`/events/${id}/register`, data)
  return response.data
}

export const lookupTicket = async (code, email) => {
  const response = await api.get(`/events/tickets/${encodeURIComponent(code?.trim())}`, {
    params: { email: email?.trim() }
  })
  return response.data
}

export const getTicketByCode = async (code, email) => {
  const params = email ? { email: email.trim() } : {}
  const response = await api.get(`/events/tickets/${encodeURIComponent(code?.trim())}`, { params })
  return response.data
}

export const cancelTicketByAttendee = async (code, email) => {
  const response = await api.post(`/events/tickets/${encodeURIComponent(code?.trim())}/cancel`, {
    email: email?.trim()
  })
  return response.data
}

/* ==========================================================================
   AUTH API ENDPOINTS
   ========================================================================== */

export const login = async (credentials) => {
  const response = await api.post('/auth/login', credentials)
  return response.data
}

export const logout = async () => {
  try {
    await api.post('/auth/logout')
  } catch (err) {
    // Ignore error if network or server fails during logout
    console.warn('Logout API error:', err)
  } finally {
    localStorage.removeItem('ems_token')
    localStorage.removeItem('ems_user')
  }
}

/* ==========================================================================
   STAFF API ENDPOINTS
   ========================================================================== */

export const getStaffEvents = async (params = {}) => {
  // Try /staff/events first, fallback to /events if backend uses single route
  try {
    const response = await api.get('/staff/events', { params })
    return response.data
  } catch (error) {
    if (error.response?.status === 404) {
      const response = await api.get('/events', { params: { ...params, all: true } })
      return response.data
    }
    throw error
  }
}

export const getStaffEvent = async (id) => {
  const response = await api.get(`/staff/events/${id}`)
  return response.data
}

export const createEvent = async (data) => {
  try {
    const response = await api.post('/staff/events', data)
    return response.data
  } catch (error) {
    if (error.response?.status === 404) {
      const response = await api.post('/events', data)
      return response.data
    }
    throw error
  }
}

export const updateEvent = async (id, data) => {
  try {
    const response = await api.put(`/staff/events/${id}`, data)
    return response.data
  } catch (error) {
    if (error.response?.status === 404) {
      const response = await api.put(`/events/${id}`, data)
      return response.data
    }
    throw error
  }
}

export const updateEventStatus = async (id, status) => {
  try {
    const response = await api.patch(`/staff/events/${id}/status`, { status })
    return response.data
  } catch (error) {
    if (error.response?.status === 404) {
      const response = await api.patch(`/events/${id}/status`, { status })
      return response.data
    }
    throw error
  }
}

export const getRegistrations = async (eventId, search = '', page = 1, limit = 50) => {
  const params = { page, limit }
  if (search && search.trim()) {
    params.search = search.trim()
  }
  const response = await api.get(`/staff/events/${eventId}/registrations`, { params })
  return response.data
}

export const exportCSV = async (eventId, eventTitle = 'attendees') => {
  const response = await api.get(`/staff/events/${eventId}/registrations/csv`, {
    responseType: 'blob'
  })
  
  // Create blob download link
  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  const safeFilename = `${eventTitle.toLowerCase().replace(/[^a-z0-9]/g, '_')}_attendees.csv`
  link.setAttribute('download', safeFilename)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
  return true
}

export const exportXLSX = async (eventId, eventTitle = 'attendees') => {
  const response = await api.get(`/staff/events/${eventId}/registrations/xlsx`, {
    responseType: 'blob'
  })

  const blob = new Blob([response.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  const safeFilename = `${eventTitle.toLowerCase().replace(/[^a-z0-9]/g, '_')}_attendees.xlsx`
  link.setAttribute('download', safeFilename)
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
  return true
}

export const checkIn = async (eventId, ticketCode) => {
  const response = await api.post(`/staff/events/${eventId}/checkin`, {
    ticketCode: ticketCode?.trim(),
    code: ticketCode?.trim()
  })
  return response.data
}

export const undoCheckIn = async (eventId, registrationId) => {
  const response = await api.post(`/staff/events/${eventId}/undo-checkin`, { registrationId })
  return response.data
}

export const cancelRegistration = async (id) => {
  try {
    const response = await api.delete(`/staff/registrations/${id}`)
    return response.data
  } catch (error) {
    if (error.response?.status === 404 || error.response?.status === 405) {
      const response = await api.patch(`/staff/registrations/${id}/cancel`)
      return response.data
    }
    throw error
  }
}

export const promoteRegistration = async (id) => {
  const response = await api.post(`/staff/registrations/${id}/promote`)
  return response.data
}

export const getDashboard = async () => {
  try {
    const response = await api.get('/staff/dashboard')
    return response.data
  } catch (error) {
    if (error.response?.status === 404) {
      const response = await api.get('/dashboard')
      return response.data
    }
    throw error
  }
}

export const getAuditLogs = async (params = {}) => {
  try {
    const response = await api.get('/staff/audit-logs', { params })
    return response.data
  } catch (error) {
    if (error.response?.status === 404) {
      const response = await api.get('/audit-logs', { params })
      return response.data
    }
    throw error
  }
}

export const getStaffTeam = async () => {
  const response = await api.get('/staff/users')
  return response.data
}

export const inviteStaffMember = async (data) => {
  const response = await api.post('/staff/invites', data)
  return response.data
}

export const revokeStaffInvite = async (id) => {
  const response = await api.delete(`/staff/invites/${id}`)
  return response.data
}

export const deleteStaffUser = async (id) => {
  const response = await api.delete(`/staff/users/${id}`)
  return response.data
}

export const verifyStaffInvite = async (token) => {
  const response = await api.get(`/auth/invites/${encodeURIComponent(token)}`)
  return response.data
}

export const acceptStaffInvite = async (data) => {
  const response = await api.post('/auth/accept-invite', data)
  return response.data
}

export const forgotPassword = async (email) => {
  const response = await api.post('/auth/forgot-password', { email })
  return response.data
}

export const resetPassword = async (data) => {
  const response = await api.post('/auth/reset-password', data)
  return response.data
}

export default api
