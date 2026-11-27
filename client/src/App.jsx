import React, { Suspense, lazy, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import { PageSkeleton } from './components/ui/Skeleton'

// Eagerly loaded primary entry routes
import Welcome from './pages/attendee/Welcome'
import EventList from './pages/attendee/EventList'

// Lazy-loaded secondary & staff routes for smaller initial bundle
const EventDetails = lazy(() => import('./pages/attendee/EventDetails'))
const Register = lazy(() => import('./pages/attendee/Register'))
const Ticket = lazy(() => import('./pages/attendee/Ticket'))
const LookupTicket = lazy(() => import('./pages/attendee/LookupTicket'))
const AttendeeHelp = lazy(() => import('./pages/attendee/AttendeeHelp'))
const Legal = lazy(() => import('./pages/attendee/Legal'))

const Login = lazy(() => import('./pages/staff/Login'))
const Dashboard = lazy(() => import('./pages/staff/Dashboard'))
const EventManagement = lazy(() => import('./pages/staff/EventManagement'))
const AttendeeList = lazy(() => import('./pages/staff/AttendeeList'))
const CheckIn = lazy(() => import('./pages/staff/CheckIn'))
const AuditLogs = lazy(() => import('./pages/staff/AuditLogs'))
const StaffTeam = lazy(() => import('./pages/staff/StaffTeam'))
const Help = lazy(() => import('./pages/staff/Help'))
const AcceptInvite = lazy(() => import('./pages/staff/AcceptInvite'))
const ResetPassword = lazy(() => import('./pages/staff/ResetPassword'))

const PageFallback = () => <PageSkeleton />

function getPageTitle(pathname) {
  if (pathname === '/' || pathname === '/events') return 'convene'
  if (/^\/events\/[^/]+\/register$/.test(pathname)) return 'convene signup'
  if (/^\/events\/[^/]+$/.test(pathname)) return 'convene event'
  if (/^\/ticket\/[^/]+$/.test(pathname)) return 'convene ticket'
  if (pathname === '/lookup') return 'convene lookup'
  if (pathname === '/help') return 'convene help'
  if (pathname === '/privacy') return 'convene privacy'
  if (pathname === '/terms') return 'convene terms'
  if (pathname === '/staff/login') return 'convene login'
  if (pathname === '/staff/accept-invite') return 'convene accept invite'
  if (pathname === '/staff/reset-password') return 'convene reset password'
  if (pathname === '/staff/dashboard') return 'convene dashboard'
  if (pathname === '/staff/events') return 'convene events'
  if (/^\/staff\/events\/[^/]+\/attendees$/.test(pathname)) return 'convene attendees'
  if (/^\/staff\/events\/[^/]+\/checkin$/.test(pathname) || pathname === '/staff/checkin') return 'convene check-in'
  if (pathname === '/staff/audit-logs') return 'convene audit logs'
  if (pathname === '/staff/team') return 'convene team'
  if (pathname === '/staff/help') return 'convene help'
  return 'convene'
}

function App() {
  const location = useLocation()
  const isHome = location.pathname === '/'

  useEffect(() => {
    document.title = getPageTitle(location.pathname)
  }, [location.pathname])

  return (
    <>
      <Suspense fallback={<PageFallback />}>
        <Routes>
        {/* Public / Attendee Routes (EventList renders behind Welcome modal on /) */}
        <Route path="/" element={<EventList />} />
        <Route path="/events" element={<EventList />} />
        <Route path="/events/:id" element={<EventDetails />} />
        <Route path="/events/:id/register" element={<Register />} />
        <Route path="/ticket/:code" element={<Ticket />} />
        <Route path="/lookup" element={<LookupTicket />} />
        <Route path="/help" element={<AttendeeHelp />} />
        <Route path="/privacy" element={<Legal type="privacy" />} />
        <Route path="/terms" element={<Legal type="terms" />} />

      {/* Staff Public Routes */}
      <Route path="/staff/login" element={<Login />} />
      <Route path="/staff/accept-invite" element={<AcceptInvite />} />
      <Route path="/staff/reset-password" element={<ResetPassword />} />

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
          <ProtectedRoute requiredRole="organizer">
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff/events"
        element={
          <ProtectedRoute requiredRole="organizer">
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
          <ProtectedRoute requiredRole="organizer">
            <AuditLogs />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff/team"
        element={
          <ProtectedRoute requiredRole="organizer">
            <StaffTeam />
          </ProtectedRoute>
        }
      />
      <Route
        path="/staff/help"
        element={
          <ProtectedRoute>
            <Help />
          </ProtectedRoute>
        }
      />

        {/* Fallback 404 Route */}
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Welcome isOpen={isHome} />
    </>
  )
}

export default App
