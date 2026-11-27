import React, { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Calendar,
  MapPin,
  Users,
  ScanLine,
  Plus
} from 'lucide-react'
import { getDashboard, getStaffEvents, updateEventStatus } from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import { Skeleton, TableRowsSkeleton } from '../../components/ui/Skeleton'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import clsx from 'clsx'

export const Dashboard = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('all')
  const [publishingId, setPublishingId] = useState(null)

  const { data: dashboardData, isLoading: isDashboardLoading } = useQuery({
    queryKey: ['staff', 'dashboard'],
    queryFn: async () => {
      try {
        return await getDashboard()
      } catch {
        const eventsData = await getStaffEvents()
        const rawEvents = Array.isArray(eventsData)
          ? eventsData
          : eventsData?.events || eventsData?.data || []

        const normalized = rawEvents.map((ev) => ({
          ...ev,
          totalRegistered: ev.counts?.total ?? ev.totalRegistered ?? 0,
          confirmed: ev.counts?.confirmed ?? ev.confirmed ?? 0,
          waitlisted: ev.counts?.waitlisted ?? ev.waitlisted ?? 0,
          cancelled: ev.counts?.cancelled ?? ev.cancelled ?? 0,
          checkedIn: ev.counts?.checkedIn ?? ev.checkedIn ?? 0,
          hasStarted: ev.counts?.hasStarted ?? ev.hasStarted ?? (ev.startsAt ? new Date() >= new Date(ev.startsAt) : false),
          noShows: ev.counts?.noShows ?? ev.noShows ?? null,
          spotsLeft: ev.counts?.spotsLeft ?? Math.max(0, (ev.capacity || 0) - (ev.counts?.confirmed ?? 0))
        }))

        return { events: normalized }
      }
    }
  })

  const publishMutation = useMutation({
    mutationFn: (eventId) => updateEventStatus(eventId, 'published'),
    onMutate: (eventId) => setPublishingId(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
    onSettled: () => setPublishingId(null)
  })

  const events = useMemo(() => {
    const raw =
      dashboardData?.events ||
      dashboardData?.recentEvents ||
      dashboardData?.data ||
      []

    return raw.map((ev) => {
      const capacity = Number(ev.capacity) || 0
      const confirmed =
        ev.confirmed ??
        ev.counts?.confirmed ??
        ev._count?.registrations ??
        ev.registeredCount ??
        0
      const waitlisted = ev.waitlisted ?? ev.counts?.waitlisted ?? 0
      const cancelled = ev.cancelled ?? ev.counts?.cancelled ?? 0
      const checkedIn = ev.checkedIn ?? ev.counts?.checkedIn ?? ev._count?.checkIns ?? 0
      const startVal = ev.startsAt || ev.startDate
      const hasStarted = ev.hasStarted ?? ev.counts?.hasStarted ?? (startVal ? new Date() >= new Date(startVal) : false)
      const noShows =
        ev.noShows !== undefined
          ? ev.noShows
          : ev.counts?.noShows !== undefined
          ? ev.counts.noShows
          : hasStarted
          ? Math.max(0, (Number(confirmed) || 0) - (Number(checkedIn) || 0))
          : null
      const spotsLeft = ev.spotsLeft ?? ev.counts?.spotsLeft ?? Math.max(0, capacity - confirmed)

      return {
        ...ev,
        capacity,
        confirmed: Number(confirmed) || 0,
        waitlisted: Number(waitlisted) || 0,
        cancelled: Number(cancelled) || 0,
        checkedIn: Number(checkedIn) || 0,
        hasStarted: Boolean(hasStarted),
        noShows: noShows === null ? null : Number(noShows) || 0,
        spotsLeft: Number(spotsLeft) || 0
      }
    })
  }, [dashboardData])

  const metrics = useMemo(() => {
    const now = new Date()
    const toManilaDateKey = (d) =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date(d))
    const todayStr = toManilaDateKey(now)

    const publishedEvents = events.filter((e) => (e.status || '').toLowerCase() === 'published')
    const draftEvents = events.filter((e) => (e.status || '').toLowerCase() === 'draft')

    const publishedRegistrations = publishedEvents.reduce((sum, e) => sum + e.confirmed, 0)
    const totalWaitlisted = events.reduce((sum, e) => sum + e.waitlisted, 0)

    const todayEvents = events.filter((e) => {
      const start = e.startsAt || e.startDate
      return start && toManilaDateKey(start) === todayStr
    })
    const checkedInToday = todayEvents.reduce((sum, e) => sum + e.checkedIn, 0)

    const fullEvent = publishedEvents.find((e) => e.capacity > 0 && e.confirmed >= e.capacity)

    const upcomingPublished = publishedEvents
      .filter((e) => new Date(e.endsAt || e.startsAt || e.startDate) >= now)
      .sort((a, b) => new Date(a.startsAt || a.startDate) - new Date(b.startsAt || b.startDate))

    const nextEvent = upcomingPublished[0] || null

    const upcomingCount = events.filter((e) => {
      const endVal = e.endsAt || e.endDate || e.startsAt || e.startDate
      return endVal ? new Date(endVal) >= now : false
    }).length

    return {
      totalEvents: events.length,
      upcomingCount,
      publishedCount: publishedEvents.length,
      draftCount: draftEvents.length,
      publishedRegistrations,
      checkedInToday,
      todayEventsCount: todayEvents.length,
      totalWaitlisted,
      fullEvent,
      nextEvent
    }
  }, [events])

  const filteredEvents = useMemo(() => {
    const now = new Date()
    const sorted = [...events].sort(
      (a, b) => new Date(a.startsAt || a.startDate) - new Date(b.startsAt || b.startDate)
    )
    if (statusFilter === 'all') return sorted
    if (statusFilter === 'upcoming') {
      return sorted.filter((e) => {
        const endVal = e.endsAt || e.endDate || e.startsAt || e.startDate
        return endVal ? new Date(endVal) >= now : false
      })
    }
    return sorted.filter((e) => (e.status || '').toLowerCase() === statusFilter)
  }, [events, statusFilter])

  const getStatusBadge = (status = 'published') => {
    switch (status.toLowerCase()) {
      case 'published':
        return <Badge variant="success" withDot>Published</Badge>
      case 'draft':
        return <Badge variant="gray" withDot>Draft</Badge>
      case 'closed':
        return <Badge variant="warning" withDot>Closed</Badge>
      case 'cancelled':
        return <Badge variant="danger" withDot>Cancelled</Badge>
      default:
        return <Badge variant="purple" withDot>{status}</Badge>
    }
  }

  const nextEvent = metrics.nextEvent
  const nextFillRate =
    nextEvent && nextEvent.capacity > 0
      ? Math.round((nextEvent.confirmed / nextEvent.capacity) * 100)
      : 0

  return (
    <PageShell
      title="Dashboard"
      action={
        <Button
          size="sm"
          onClick={() => navigate('/staff/events?action=new')}
          icon={Plus}
          className="min-h-[44px] md:min-h-0 whitespace-nowrap"
        >
          Create event
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Next Event Hero Card */}
        {isDashboardLoading ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 flex-1 max-w-sm">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-7 w-64 max-w-full" />
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-56" />
            </div>
            <div className="flex-1 max-w-sm space-y-2.5">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-28 rounded-xl" />
              <Skeleton className="h-9 w-24 rounded-xl" />
            </div>
          </div>
        ) : nextEvent ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="min-w-0 lg:max-w-sm">
              <p className="text-xs font-semibold text-primary-600 dark:text-primary-400">
                Next event
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mt-1">
                {nextEvent.title}
              </h2>
              <div className="mt-2.5 space-y-1 text-sm text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 shrink-0 text-slate-400" />
                  <span>{formatManila(nextEvent.startsAt || nextEvent.startDate, 'MMM d, yyyy, h:mm a')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 shrink-0 text-slate-400" />
                  <span className="truncate">{nextEvent.venue}</span>
                </div>
              </div>
            </div>

            <div className="flex-1 max-w-sm">
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {nextEvent.confirmed}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                  of {nextEvent.capacity || '∞'} registered
                </span>
              </div>
              {nextEvent.capacity > 0 && (
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2.5">
                  <div
                    className="h-full bg-primary-600 rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, nextFillRate)}%` }}
                  />
                </div>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
                {nextEvent.spotsLeft} {nextEvent.spotsLeft === 1 ? 'spot' : 'spots'} left. {nextEvent.waitlisted} on the waitlist.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 shrink-0 sm:min-w-[180px]">
              <Button
                size="md"
                onClick={() => navigate(`/staff/events/${nextEvent.id}/checkin`)}
                icon={ScanLine}
                className="justify-center py-2.5"
              >
                Open check-in
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => navigate(`/staff/events/${nextEvent.id}/attendees`)}
                icon={Users}
                className="justify-center py-2.5"
              >
                View attendees
              </Button>
            </div>
          </div>
        ) : null}

        {/* 4 Summary Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            {
              label: 'Events',
              value: metrics.totalEvents,
              subtext: `${metrics.publishedCount} published, ${metrics.draftCount} draft`
            },
            {
              label: 'Registrations',
              value: metrics.publishedRegistrations,
              subtext: 'Across published events'
            },
            {
              label: 'Checked in today',
              value: metrics.checkedInToday,
              subtext:
                metrics.todayEventsCount === 0
                  ? 'No event is running today'
                  : `${metrics.todayEventsCount} event${metrics.todayEventsCount > 1 ? 's' : ''} running today`
            },
            {
              label: 'Waitlisted',
              value: metrics.totalWaitlisted,
              subtext: metrics.fullEvent
                ? `${metrics.fullEvent.title.split(':')[0]} is full`
                : metrics.totalWaitlisted > 0
                ? 'Across all events'
                : 'No waitlisted attendees'
            }
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {stat.label}
              </p>
              {isDashboardLoading ? (
                <div className="h-8 w-12 bg-slate-100 dark:bg-slate-800 rounded-md animate-pulse mt-1.5" />
              ) : (
                <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums leading-tight mt-1">
                  {stat.value}
                </p>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                {stat.subtext}
              </p>
            </div>
          ))}
        </div>

        {/* Events Table Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Events
            </h3>

            <div className="inline-flex items-center p-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 overflow-x-auto max-w-full [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {[
                { key: 'all', label: 'All', count: metrics.totalEvents },
                { key: 'upcoming', label: 'Upcoming', count: metrics.upcomingCount },
                { key: 'published', label: 'Published', count: metrics.publishedCount },
                { key: 'draft', label: 'Draft', count: metrics.draftCount }
              ].map((tab) => {
                const active = statusFilter === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={clsx(
                      'px-3.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 tabular-nums',
                      active
                        ? 'bg-primary-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    )}
                  >
                    <span>{tab.label}</span>
                    <span className={active ? 'text-white/90' : 'text-slate-400 dark:text-slate-500'}>
                      {tab.count}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {isDashboardLoading ? (
            <div className="px-6 py-2">
              <TableRowsSkeleton rows={4} />
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="text-center py-12 px-4">
              <Calendar className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No {statusFilter === 'all' ? '' : `${statusFilter} `}events
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
                {statusFilter === 'all'
                  ? 'Get started by creating your first event.'
                  : 'Try switching to another filter tab.'}
              </p>
              {statusFilter === 'all' && (
                <Button
                  size="sm"
                  onClick={() => navigate('/staff/events?action=new')}
                  icon={Plus}
                >
                  Create event
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {filteredEvents.map((event) => {
                  const fillRate =
                    event.capacity > 0
                      ? Math.round((event.confirmed / event.capacity) * 100)
                      : 0
                  const isFull = event.capacity > 0 && event.confirmed >= event.capacity
                  const isDraft = (event.status || '').toLowerCase() === 'draft'

                  return (
                    <div key={event.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white leading-snug">
                            {event.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy, h:mm a')}
                          </div>
                        </div>
                        <div className="shrink-0">
                          {getStatusBadge(event.status)}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="grid grid-cols-3 gap-2 text-xs tabular-nums bg-slate-50/80 dark:bg-slate-800/40 rounded-xl p-2.5">
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Confirmed</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {event.confirmed}
                            </span>
                            <span className="text-slate-400 dark:text-slate-500">
                              {' '}/ {event.capacity || '∞'}
                            </span>
                            {isFull && (
                              <span className="ml-1 font-semibold text-primary-600 dark:text-primary-400">
                                Full
                              </span>
                            )}
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Waitlisted</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {event.waitlisted}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Cancelled</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {event.cancelled}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">Checked in</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {event.checkedIn}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">No-shows</span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {event.hasStarted ? (event.noShows ?? Math.max(0, event.confirmed - event.checkedIn)) : '—'}
                            </span>
                          </div>
                        </div>
                        {event.capacity > 0 && (
                          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary-600 rounded-full transition-all duration-300"
                              style={{ width: `${Math.min(100, fillRate)}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-0.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/staff/events/${event.id}/attendees`)}
                          className="flex-1 justify-center"
                        >
                          Attendees
                        </Button>
                        {isDraft ? (
                          <Button
                            variant="primary"
                            size="sm"
                            isLoading={publishingId === event.id}
                            onClick={() => publishMutation.mutate(event.id)}
                            className="flex-1 justify-center"
                          >
                            Publish
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => navigate(`/staff/events/${event.id}/checkin`)}
                            className="flex-1 justify-center"
                          >
                            Check in
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-6 py-3">Event</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Confirmed</th>
                    <th className="px-4 py-3">Waitlist</th>
                    <th className="px-4 py-3">Cancelled</th>
                    <th className="px-4 py-3">Checked in</th>
                    <th className="px-4 py-3">No-shows</th>
                    <th className="px-6 py-3 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredEvents.map((event) => {
                    const fillRate =
                      event.capacity > 0
                        ? Math.round((event.confirmed / event.capacity) * 100)
                        : 0
                    const isFull = event.capacity > 0 && event.confirmed >= event.capacity
                    const isDraft = (event.status || '').toLowerCase() === 'draft'

                    return (
                      <tr
                        key={event.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-6 py-4 max-w-xs">
                          <div className="font-semibold text-slate-900 dark:text-white leading-snug">
                            {event.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy, h:mm a')}
                          </div>
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          {getStatusBadge(event.status)}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 tabular-nums">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {event.confirmed}
                            </span>
                            <span className="text-slate-400 dark:text-slate-500">
                              / {event.capacity || '∞'}
                            </span>
                            {isFull && (
                              <span className="text-xs font-semibold text-primary-600 dark:text-primary-400">
                                Full
                              </span>
                            )}
                          </div>
                          {event.capacity > 0 && (
                            <div className="w-24 bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
                              <div
                                className="h-full bg-primary-600 rounded-full transition-all duration-300"
                                style={{ width: `${Math.min(100, fillRate)}%` }}
                              />
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap tabular-nums">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {event.waitlisted}
                          </span>
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap tabular-nums">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {event.cancelled}
                          </span>
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap tabular-nums">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {event.checkedIn}
                          </span>
                        </td>

                        <td className="px-4 py-4 whitespace-nowrap tabular-nums">
                          {event.hasStarted ? (
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {event.noShows ?? Math.max(0, event.confirmed - event.checkedIn)}
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-500" title="Shown after event starts">
                              —
                            </span>
                          )}
                        </td>

                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => navigate(`/staff/events/${event.id}/attendees`)}
                            >
                              Attendees
                            </Button>
                            {isDraft ? (
                              <Button
                                variant="primary"
                                size="sm"
                                isLoading={publishingId === event.id}
                                onClick={() => publishMutation.mutate(event.id)}
                                className="min-w-[92px] justify-center"
                              >
                                Publish
                              </Button>
                            ) : (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => navigate(`/staff/events/${event.id}/checkin`)}
                                className="min-w-[92px] justify-center"
                              >
                                Check in
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      </div>
    </PageShell>
  )
}

export default Dashboard
