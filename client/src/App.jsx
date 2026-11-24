import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'

// Attendee / Public Pages
import EventList from './pages/attendee/EventList'
import EventDetails from './pages/attendee/EventDetails'
import Register from './pages/attendee/Register'
import Ticket from './pages/attendee/Ticket'
import LookupTicket from './pages/attendee/LookupTicket'

// Staff Pages
import Login from './pages/staff/Login'
import Dashboard from './pages/staff/Dashboard'
import EventManagement from './pages/staff/EventManagement'
import AttendeeList from './pages/staff/AttendeeList'
import CheckIn from './pages/staff/CheckIn'
import AuditLogs from './pages/staff/AuditLogs'

function App() {
  return (
    <Routes>
      {/* Public / Attendee Routes */}
      <Route path="/" element={<EventList />} />
      <Route path="/events/:id" element={<EventDetails />} />
      <Route path="/events/:id/register" element={<Register />} />
      <Route path="/ticket/:code" element={<Ticket />} />
      <Route path="/lookup" element={<LookupTicket />} />

      {/* Staff Public Route */}
      <Route path="/staff/login" element={<Login />} />

      {/* Staff Protected Routes */}
      <Route
        path="/staff"
        element={
          <ProtectedRoute>
            <Navigate to="/staff/dashboard" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff/events"
        element={
          <ProtectedRoute>
            <EventManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff/events/:id/attendees"
        element={
          <ProtectedRoute>
            <AttendeeList />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff/events/:id/checkin"
        element={
          <ProtectedRoute>
            <CheckIn />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff/checkin"
        element={
          <ProtectedRoute>
            <CheckIn />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff/audit-logs"
        element={
          <ProtectedRoute>
            <AuditLogs />
          </ProtectedRoute>
        }
      />

      {/* Fallback 404 Route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
