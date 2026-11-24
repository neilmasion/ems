import React from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  ArrowLeft,
  Share2,
  CheckCircle,
  CheckCircle2,
  AlertCircle
} from 'lucide-react'
import { getEvent } from '../../lib/api'
import { formatManila, formatManilaRange } from '../../lib/date'
import { getSavedTicket } from '../../lib/myTickets'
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

  // Normalize event
  const event = data?.event || data?.data || data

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
          <Button variant="primary" onClick={() => navigate('/')}>
            Back to All Events
          </Button>
        </div>
      </AttendeeLayout>
    )
  }

  // Calculate capacity & spots
  const capacity = Number(event.capacity) || 0
  const registeredCount =
    event._count?.registrations ??
    event.registeredCount ??
    event.attendeesCount ??
    event.confirmedCount ??
    (Array.isArray(event.registrations) ? event.registrations.length : 0)
  const spotsLeft = Math.max(0, capacity - registeredCount)
  const isFull = capacity > 0 && spotsLeft <= 0

  // Check event status
  const now = new Date()
  const startDate = (event.startsAt || event.startDate) ? new Date(event.startsAt || event.startDate) : null
  const endDate = (event.endsAt || event.endDate) ? new Date(event.endsAt || event.endDate) : startDate
  const isPast = endDate && endDate < now
  const isOngoing = startDate && endDate && startDate <= now && endDate >= now
  const savedTicket = getSavedTicket(event.id)
  const isJoined = Boolean(savedTicket)
  const isWaitlisted = savedTicket?.status?.toLowerCase() === 'waitlisted'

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
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Top Back Navigation */}
        <div className="flex items-center justify-between">
          <Link
            to="/"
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

        {/* Hero Card */}
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
          {/* Header Banner */}
          <div className="p-6 sm:p-8 border-b border-gray-100 bg-gradient-to-r from-primary-900 via-primary-800 to-indigo-900 text-white">
            <div className="flex flex-wrap items-center gap-2 mb-3">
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
                <span className="text-xs bg-white/20 text-white px-2.5 py-0.5 rounded-full font-medium">
                  {event.category}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white mb-4">
              {event.title}
            </h1>

            <p className="text-primary-100 text-sm sm:text-base max-w-2xl">
              Organized by Event Management System
            </p>
          </div>

          {/* Key Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-100 border-b border-gray-100 bg-gray-50/50">
            {/* Date */}
            <div className="p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-primary-100 text-primary-700 flex items-center justify-center shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Date
                </p>
                <p className="text-sm font-bold text-gray-900 mt-0.5">
                  {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy')}
                </p>
                <p className="text-xs text-gray-500">
                  {formatManila(event.startsAt || event.startDate, 'h:mm a')}
                  {(event.endsAt || event.endDate) && ` – ${formatManila(event.endsAt || event.endDate, 'h:mm a')}`}
                </p>
              </div>
            </div>

            {/* Venue */}
            <div className="p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-primary-100 text-primary-700 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Location
                </p>
                <p className="text-sm font-bold text-gray-900 mt-0.5 truncate">
                  {event.venue || 'To Be Announced'}
                </p>
                <p className="text-xs text-gray-500 truncate">
                  Physical Venue
                </p>
              </div>
            </div>

            {/* Capacity / Spots */}
            <div className="p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-primary-100 text-primary-700 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Capacity
                </p>
                <p className="text-sm font-bold text-gray-900 mt-0.5">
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
                <p className="text-xs text-gray-500">
                  {registeredCount} registered of {capacity || '∞'} limit
                </p>
              </div>
            </div>
          </div>

          {/* Spots Progress Bar */}
          {capacity > 0 && (
            <div className="px-6 sm:px-8 py-4 bg-gray-50 border-b border-gray-100">
              <div className="flex justify-between items-center text-xs font-medium text-gray-600 mb-1.5">
                <span>Registration Status</span>
                <span>{fillPercentage}% Filled</span>
              </div>
              <div className="w-full bg-gray-200 h-2.5 rounded-full overflow-hidden">
                <div
                  className={clsx('h-full rounded-full transition-all duration-500', progressColor)}
                  style={{ width: `${fillPercentage}%` }}
                />
              </div>
            </div>
          )}

          {/* Description Section */}
          <div className="p-6 sm:p-8">
            <h2 className="text-lg font-bold text-gray-900 mb-4">About This Event</h2>
            <div className="prose prose-purple text-gray-700 max-w-none text-sm leading-relaxed whitespace-pre-line">
              {event.description || 'No description provided for this event.'}
            </div>
          </div>

          {/* Action / Registration Footer */}
          <div className="p-6 sm:p-8 bg-gray-50 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            {isPast ? (
              <div className="w-full text-center py-2 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-sm font-semibold">
                This event has ended. Registrations are closed.
              </div>
            ) : isJoined ? (
              <>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-green-100 text-green-700 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-green-800">
                      {isWaitlisted
                        ? `You're on the waitlist${savedTicket.waitlistPosition ? ` (#${savedTicket.waitlistPosition})` : ''}`
                        : "You've already joined this event!"}
                    </p>
                    <p className="text-xs text-gray-600">
                      Ticket Code: <span className="font-mono font-semibold text-gray-900">{savedTicket.ticketCode}</span>
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-auto flex flex-col sm:flex-row items-center gap-2.5">
                  <Button
                    size="lg"
                    variant="secondary"
                    disabled
                    className="w-full sm:w-auto cursor-default bg-green-100 text-green-800 border-green-200"
                  >
                    <CheckCircle2 className="w-4 h-4 mr-1.5 inline" />
                    {isWaitlisted ? 'Waitlisted' : 'Joined'}
                  </Button>
                  <Button
                    size="lg"
                    variant="primary"
                    onClick={() =>
                      navigate(`/ticket/${savedTicket.ticketCode}`, {
                        state: { email: savedTicket.email }
                      })
                    }
                    className="w-full sm:w-auto"
                  >
                    View My Ticket
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    Ready to attend?
                  </p>
                  <p className="text-xs text-gray-500">
                    Registration is free and takes less than a minute.
                  </p>
                </div>

                <div className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    disabled={isFull}
                    onClick={() => navigate(`/events/${event.id}/register`)}
                    className="w-full sm:w-auto min-w-[180px]"
                  >
                    {isFull ? 'Event Full' : 'Register Now'}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AttendeeLayout>
  )
}

export default EventDetails
