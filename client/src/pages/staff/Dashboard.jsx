import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Calendar,
  Users,
  CheckCircle2,
  Clock,
  ArrowRight,
  TrendingUp,
  QrCode,
  UserCheck,
  Plus
} from 'lucide-react'
import { getDashboard, getStaffEvents } from '../../lib/api'
import { formatManila } from '../../lib/date'
import { useAuth } from '../../context/AuthContext'
import PageShell from '../../components/layout/PageShell'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import clsx from 'clsx'

export const Dashboard = () => {
  const { user } = useAuth()
  const navigate = useNavigate()

  // Query dashboard statistics & staff events
  const { data: dashboardData, isLoading: isDashboardLoading } = useQuery({
    queryKey: ['staff', 'dashboard'],
    queryFn: async () => {
      try {
        return await getDashboard()
      } catch (err) {
        // Fallback to synthesizing dashboard stats from events
        const eventsData = await getStaffEvents()
        const events = Array.isArray(eventsData)
          ? eventsData
          : eventsData?.events || eventsData?.data || []

        const totalEvents = events.length
        let totalRegistrations = 0
        let totalCheckedIn = 0
        let todayEvents = 0

        const todayStr = new Date().toISOString().slice(0, 10)

        events.forEach((ev) => {
          const regCount =
            ev._count?.registrations ??
            ev.registeredCount ??
            ev.attendeesCount ??
            ev.confirmedCount ??
            0
          const checkCount = ev.checkedInCount ?? ev._count?.checkIns ?? 0
          totalRegistrations += Number(regCount) || 0
          totalCheckedIn += Number(checkCount) || 0

          if ((ev.startsAt || ev.startDate) && (ev.startsAt || ev.startDate).slice(0, 10) === todayStr) {
            todayEvents++
          }
        })

        return {
          stats: {
            totalEvents,
            totalRegistrations,
            totalCheckedIn,
            todayEvents
          },
          events
        }
      }
    }
  })

  // Normalize stats and events list
  const stats = dashboardData?.stats || {
    totalEvents: dashboardData?.totalEvents ?? 0,
    totalRegistrations: dashboardData?.totalRegistrations ?? 0,
    totalCheckedIn: dashboardData?.totalCheckedIn ?? 0,
    todayEvents: dashboardData?.todayEvents ?? 0
  }

  const events =
    dashboardData?.events ||
    dashboardData?.recentEvents ||
    dashboardData?.data ||
    []

  const getStatusBadge = (status = 'PUBLISHED') => {
    switch (status.toUpperCase()) {
      case 'PUBLISHED':
        return <Badge variant="success" withDot>Published</Badge>
      case 'DRAFT':
        return <Badge variant="gray">Draft</Badge>
      case 'CLOSED':
        return <Badge variant="warning">Closed</Badge>
      case 'CANCELLED':
        return <Badge variant="danger">Cancelled</Badge>
      default:
        return <Badge variant="purple">{status}</Badge>
    }
  }

  return (
    <PageShell
      title="Dashboard"
      subtitle="Overview of events, attendance, and quick management tools"
      action={
        <Button
          size="sm"
          onClick={() => navigate('/staff/events?action=new')}
          icon={Plus}
        >
          Create Event
        </Button>
      }
    >
      <div className="space-y-8">
        {/* Welcome Header */}
        <div className="bg-gradient-to-r from-primary-800 to-indigo-900 rounded-2xl p-6 sm:p-8 text-white shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, {user?.username || 'Staff'}!
            </h2>
            <p className="text-primary-100 text-sm mt-1">
              Here is what is happening across your events today.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/staff/checkin')}
              icon={QrCode}
              className="bg-white/10 hover:bg-white/20 text-white border-white/20"
            >
              Live Check-In
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/staff/events')}
              icon={Calendar}
              className="bg-white/10 hover:bg-white/20 text-white border-white/20"
            >
              All Events
            </Button>
          </div>
        </div>

        {/* 4 Summary Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Total Events */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <Calendar className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Total Events
              </p>
              <h3 className="text-2xl font-black text-gray-900 mt-0.5">
                {isDashboardLoading ? '—' : stats.totalEvents}
              </h3>
            </div>
          </div>

          {/* Total Registrations */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Total Registrations
              </p>
              <h3 className="text-2xl font-black text-gray-900 mt-0.5">
                {isDashboardLoading ? '—' : stats.totalRegistrations}
              </h3>
            </div>
          </div>

          {/* Total Checked In */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-green-50 text-green-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Total Checked In
              </p>
              <h3 className="text-2xl font-black text-gray-900 mt-0.5">
                {isDashboardLoading ? '—' : stats.totalCheckedIn}
              </h3>
            </div>
          </div>

          {/* Today's Events */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Today's Events
              </p>
              <h3 className="text-2xl font-black text-gray-900 mt-0.5">
                {isDashboardLoading ? '—' : stats.todayEvents}
              </h3>
            </div>
          </div>
        </div>

        {/* Per-Event Stats Table */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-gray-900">
                Active & Upcoming Events
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Real-time capacity tracking and check-in ratios
              </p>
            </div>

            <Link
              to="/staff/events"
              className="text-xs font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-1"
            >
              <span>Manage all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {events.length === 0 ? (
            <div className="text-center py-12 px-4">
              <Calendar className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-gray-700">No events yet</p>
              <p className="text-xs text-gray-400 mt-1 mb-4">
                Get started by creating your first event.
              </p>
              <Button
                size="sm"
                onClick={() => navigate('/staff/events?action=new')}
                icon={Plus}
              >
                Create Event
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-600">
                <thead className="bg-gray-50 text-[11px] uppercase font-bold text-gray-400 tracking-wider border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-3.5">Event Title</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Registered / Capacity</th>
                    <th className="px-6 py-3.5">Checked In / Reg</th>
                    <th className="px-6 py-3.5 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {events.slice(0, 8).map((event) => {
                    const capacity = Number(event.capacity) || 0
                    const regCount =
                      event._count?.registrations ??
                      event.registeredCount ??
                      event.attendeesCount ??
                      (Array.isArray(event.registrations) ? event.registrations.length : 0)
                    const checkCount =
                      event.checkedInCount ??
                      event._count?.checkIns ??
                      0

                    const fillRate =
                      capacity > 0 ? Math.round((regCount / capacity) * 100) : 0
                    const checkinRate =
                      regCount > 0 ? Math.round((checkCount / regCount) * 100) : 0

                    return (
                      <tr key={event.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-semibold text-gray-900 line-clamp-1">
                            {event.title}
                          </div>
                          <div className="text-xs text-gray-400 mt-0.5">
                            {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy · h:mm a')}
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          {getStatusBadge(event.status)}
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-900">
                              {regCount} / {capacity || '∞'}
                            </span>
                            {capacity > 0 && (
                              <span className="text-[11px] text-gray-400">
                                ({fillRate}%)
                              </span>
                            )}
                          </div>
                          {capacity > 0 && (
                            <div className="w-24 bg-gray-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                              <div
                                className={clsx(
                                  'h-full rounded-full',
                                  fillRate >= 90
                                    ? 'bg-red-500'
                                    : fillRate >= 60
                                    ? 'bg-amber-500'
                                    : 'bg-primary-600'
                                )}
                                style={{ width: `${Math.min(100, fillRate)}%` }}
                              />
                            </div>
                          )}
                        </td>

                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-900">
                              {checkCount} / {regCount}
                            </span>
                            {regCount > 0 && (
                              <span className="text-[11px] text-green-600 font-semibold">
                                ({checkinRate}%)
                              </span>
                            )}
                          </div>
                          {regCount > 0 && (
                            <div className="w-24 bg-gray-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                              <div
                                className="h-full bg-green-500 rounded-full"
                                style={{ width: `${Math.min(100, checkinRate)}%` }}
                              />
                            </div>
                          )}
                        </td>

                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                navigate(`/staff/events/${event.id}/attendees`)
                              }
                              icon={UserCheck}
                            >
                              Attendees
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() =>
                                navigate(`/staff/events/${event.id}/checkin`)
                              }
                              icon={QrCode}
                            >
                              Check In
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  )
}

export default Dashboard
