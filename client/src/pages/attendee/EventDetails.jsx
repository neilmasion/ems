import React from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  ArrowLeft,
  ArrowRight,
  Share2,
  CheckCircle,
  AlertCircle
} from 'lucide-react'
import { getEvent, getEvents } from '../../lib/api'
import { formatManila, formatManilaRange } from '../../lib/date'
import AttendeeLayout from '../../components/layout/AttendeeLayout'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import toast from 'react-hot-toast'
import clsx from 'clsx'

export const EventDetails = () => {
  const { id } = useParams()
  const navigate = useNavigate()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['event', id],
    queryFn: () => getEvent(id),
    enabled: Boolean(id)
  })

  const { data: allEventsData } = useQuery({
    queryKey: ['events', 'public'],
    queryFn: () => getEvents()
  })

  // Normalize event
  const event = data?.event || data?.data || data
  const allEvents = Array.isArray(allEventsData)
    ? allEventsData
    : allEventsData?.events || allEventsData?.data || []
  const relatedEvents = allEvents.filter((item) => item.id !== id).slice(0, 3)

  if (isLoading) {
    return (
      <AttendeeLayout>
        <div className="max-w-4xl mx-auto py-8 animate-pulse space-y-6">
          <div className="h-6 w-32 bg-gray-200 rounded" />
          <div className="h-10 w-3/4 bg-gray-200 rounded" />
          <div className="h-64 bg-gray-200 rounded-2xl" />
        </div>
      </AttendeeLayout>
    )
  }

  if (isError || !event) {
    return (
      <AttendeeLayout>
        <div className="max-w-xl mx-auto text-center py-16 bg-white rounded-2xl border border-gray-200 p-8">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Event Not Found</h2>
          <p className="text-sm text-gray-500 mb-6">
            The event you are looking for may have been removed or does not exist.
          </p>
          <Button variant="primary" onClick={() => navigate('/events')}>
            Back to All Events
          </Button>
        </div>
      </AttendeeLayout>
    )
  }

  // Calculate capacity & spots
  const capacity = Number(event.capacity) || 0
  const registeredCount =
    event.confirmedCount ??
    event._count?.registrations ??
    event.registeredCount ??
    event.attendeesCount ??
    (Array.isArray(event.registrations) ? event.registrations.length : 0)
  const spotsLeft = Math.max(0, capacity - registeredCount)
  const isFull = capacity > 0 && spotsLeft <= 0

  // Check event status
  const now = new Date()
  const startDate = (event.startsAt || event.startDate) ? new Date(event.startsAt || event.startDate) : null
  const endDate = (event.endsAt || event.endDate) ? new Date(event.endsAt || event.endDate) : startDate
  const isPast = endDate && endDate < now
  const isOngoing = startDate && endDate && startDate <= now && endDate >= now

  // Progress bar calculation
  const fillPercentage = capacity > 0 ? Math.min(100, Math.round((registeredCount / capacity) * 100)) : 0
  const progressColor =
    fillPercentage >= 90
      ? 'bg-red-500'
      : fillPercentage >= 60
      ? 'bg-amber-500'
      : 'bg-green-500'

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: event.title,
        text: `Join ${event.title}!`,
        url: window.location.href
      }).catch(() => {})
    } else {
      navigator.clipboard.writeText(window.location.href)
      toast.success('Event link copied to clipboard!')
    }
  }

  return (
    <AttendeeLayout>
      <div className="space-y-4">
        {/* Top Back Navigation */}
        <div className="flex items-center justify-between">
          <Link
            to="/events"
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-primary-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to events</span>
          </Link>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleShare}
            icon={Share2}
            className="text-gray-500"
          >
            Share
          </Button>
        </div>

        {/* Two-column fit-to-screen layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Cover Image, Title, Description */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
            {event.imageUrl && (
              <div className="h-44 sm:h-48 w-full bg-slate-100 overflow-hidden">
                <img
                  src={event.imageUrl}
                  alt={event.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Title & Description Section */}
            <div className="p-5 space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {isPast ? (
                    <Badge variant="gray" size="sm">Past Event</Badge>
                  ) : isOngoing ? (
                    <Badge variant="success" size="sm" withDot>Happening Now</Badge>
                  ) : isFull ? (
                    <Badge variant="danger" size="sm">Capacity Reached</Badge>
                  ) : (
                    <Badge variant="purple" size="sm" withDot>Upcoming</Badge>
                  )}

                  {event.category && (
                    <span className="text-xs bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full font-medium">
                      {event.category}
                    </span>
                  )}
                </div>

                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-gray-900">
                  {event.title}
                </h1>
              </div>

              <div className="pt-3 border-t border-slate-100">
                <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                  About This Event
                </h2>
                <div className="prose prose-blue text-gray-700 max-w-none text-sm leading-relaxed whitespace-pre-line">
                  {event.description || 'No description provided for this event.'}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Schedule, Venue, Capacity & Registration CTA */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            {/* Date */}
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-500/15 text-primary-600 dark:text-primary-300 flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  Date & Time
                </p>
                <p className="text-sm font-bold text-gray-900 mt-0.5 tabular-nums">
                  {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy')}
                </p>
                <p className="text-xs text-gray-500 tabular-nums">
                  {formatManila(event.startsAt || event.startDate, 'h:mm a')}
                  {(event.endsAt || event.endDate) && ` – ${formatManila(event.endsAt || event.endDate, 'h:mm a')}`}
                </p>
              </div>
            </div>

            {/* Venue */}
            <div className="flex items-start gap-3.5 pt-3 border-t border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-500/15 text-primary-600 dark:text-primary-300 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  Location
                </p>
                <p className="text-sm font-bold text-gray-900 mt-0.5">
                  {event.venue || 'To Be Announced'}
                </p>
              </div>
            </div>

            {/* Capacity */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-500/15 text-primary-600 dark:text-primary-300 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                    Capacity
                  </p>
                  <p className="text-sm font-bold text-gray-900 mt-0.5 tabular-nums">
                    {capacity > 0 ? (
                      isFull ? (
                        <span className="text-red-600 font-bold">Event is Full</span>
                      ) : (
                        <span>{spotsLeft} spots available</span>
                      )
                    ) : (
                      'Open Admission'
                    )}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {registeredCount} / {capacity || '∞'} registered
                  </p>
                </div>
              </div>

              {capacity > 0 && (
                <div>
                  <div className="flex justify-between items-center text-[11px] font-medium text-slate-500 mb-1 tabular-nums">
                    <span>Filled</span>
                    <span>{fillPercentage}%</span>
                  </div>
                  <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                    <div
                      className={clsx('h-full rounded-full transition-all duration-500', progressColor)}
                      style={{ width: `${fillPercentage}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Action / Registration CTA */}
            <div className="pt-3 border-t border-slate-100">
              {isPast ? (
                <div className="w-full text-center py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs font-semibold">
                  This event has ended. Registrations are closed.
                </div>
              ) : event.status && event.status !== 'published' ? (
                <div className="w-full text-center py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-slate-700 text-xs font-semibold">
                  Registrations are currently closed for this event.
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-gray-500">
                    {isFull
                      ? 'This event has reached full capacity. You can join the waitlist and be promoted if a spot opens.'
                      : 'Registration is free and takes less than a minute.'}
                  </p>
                  <Button
                    size="lg"
                    variant={isFull ? 'secondary' : 'primary'}
                    onClick={() => navigate(`/events/${event.id}/register`)}
                    className="w-full"
                  >
                    {isFull ? 'Join Waitlist' : 'Register Now'}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* You May Also Like */}
        {relatedEvents.length > 0 && (
          <section className="pt-4 border-t border-blue-100/80 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                You may also like
              </h2>
              <Link
                to="/events"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700 transition-colors"
              >
                <span>View all events</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {relatedEvents.map((item) => {
                const itemCapacity = item.capacity ?? 0
                const itemCount = item.confirmedCount ?? item._count?.registrations ?? 0
                const itemSpotsLeft = Math.max(0, itemCapacity - itemCount)
                const itemIsFull = itemCapacity > 0 && itemSpotsLeft === 0
                const itemInitials = (item.title || 'Event')
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2)

                return (
                  <div
                    key={item.id}
                    onClick={() => navigate(`/events/${item.id}`)}
                    className="group bg-white rounded-2xl border border-slate-200/80 p-2.5 flex flex-col hover:border-primary-300 hover:shadow-md transition-all duration-150 cursor-pointer"
                  >
                    <div
                      className={clsx(
                        'h-28 w-full rounded-xl flex items-center justify-center relative overflow-hidden select-none',
                        item.imageUrl ? 'bg-slate-100' : 'bg-primary-600'
                      )}
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <span className="text-2xl font-extrabold text-white/95 tracking-wider">
                          {itemInitials}
                        </span>
                      )}

                      <div className="absolute bottom-2 right-2">
                        {itemIsFull ? (
                          <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-red-600 text-white shadow-sm uppercase">
                            Full
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-white/95 text-slate-800 shadow-sm tabular-nums">
                            {itemSpotsLeft} of {itemCapacity} left
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="px-1.5 pt-2.5 pb-1">
                      <h3 className="font-bold text-slate-900 text-sm group-hover:text-primary-600 transition-colors line-clamp-1">
                        {item.title}
                      </h3>
                      <div className="mt-1 space-y-0.5 text-xs text-slate-500">
                        <div className="flex items-center gap-1.5 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-primary-600 shrink-0" />
                          <span className="truncate">
                            {formatManila(item.startsAt || item.startDate, 'MMM d, yyyy · h:mm a')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{item.venue || 'TBA'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </AttendeeLayout>
  )
}

export default EventDetails
