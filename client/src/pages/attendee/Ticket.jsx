import React, { useEffect } from 'react'
import { useParams, useLocation, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Printer,
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  Clock3,
  Share2,
  Download,
  ArrowLeft,
  AlertTriangle,
  QrCode
} from 'lucide-react'
import { getTicketByCode, lookupTicket } from '../../lib/api'
import { formatManila } from '../../lib/date'
import { saveTicket, removeSavedTicket } from '../../lib/myTickets'
import AttendeeLayout from '../../components/layout/AttendeeLayout'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import toast from 'react-hot-toast'

export const Ticket = () => {
  const { code } = useParams()
  const location = useLocation()
  const email = location.state?.email

  // Fetch ticket details
  const { data, isLoading, isError } = useQuery({
    queryKey: ['ticket', code, email],
    queryFn: async () => {
      try {
        return await getTicketByCode(code, email)
      } catch (err) {
        // Fallback to lookupTicket if /tickets/:code fails
        if (email) {
          return await lookupTicket(code, email)
        }
        throw err
      }
    },
    enabled: Boolean(code),
    retry: 1
  })

  // Normalize ticket & event information
  const ticket = data?.ticket || data?.registration || data?.data || data
  const event = ticket?.event || data?.event

  useEffect(() => {
    const eventId = event?.id || ticket?.eventId
    const ticketCode = ticket?.ticketCode || code
    if (!eventId || !ticketCode) return

    if ((ticket?.status || '').toLowerCase() === 'cancelled') {
      removeSavedTicket(eventId)
    } else {
      saveTicket(eventId, {
        ticketCode,
        email: ticket?.email || email || '',
        status: ticket?.status || 'confirmed',
        waitlistPosition: ticket?.waitlistPosition || null
      })
    }
  }, [event?.id, ticket?.eventId, ticket?.ticketCode, ticket?.status, ticket?.waitlistPosition, ticket?.email, code, email])

  const handlePrint = () => {
    window.print()
  }

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href)
      toast.success('Ticket link copied to clipboard!')
    }
  }

  if (isLoading) {
    return (
      <AttendeeLayout>
        <div className="max-w-md mx-auto py-12 text-center animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/2 mx-auto" />
          <div className="h-96 bg-gray-200 rounded-3xl" />
        </div>
      </AttendeeLayout>
    )
  }

  if (isError || !ticket) {
    return (
      <AttendeeLayout>
        <div className="max-w-md mx-auto text-center py-16 bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">Ticket Not Found</h2>
          <p className="text-sm text-gray-500 mb-6">
            We couldn't locate a ticket with code{' '}
            <span className="font-mono font-bold text-gray-800">{code}</span>.
          </p>
          <div className="flex flex-col gap-2">
            <Button variant="primary" onClick={() => (window.location.href = '/lookup')}>
              Find My Ticket
            </Button>
            <Button variant="ghost" onClick={() => (window.location.href = '/')}>
              Browse Events
            </Button>
          </div>
        </div>
      </AttendeeLayout>
    )
  }

  const status = ticket.status || 'CONFIRMED'
  const isWaitlisted = status.toUpperCase() === 'WAITLISTED'
  const isCancelled = status.toUpperCase() === 'CANCELLED'
  const isCheckedIn = Boolean(ticket.checkedIn || ticket.checkedInAt)

  // QR Code representation
  // Often backend provides qrCode data URL: data:image/png;base64,...
  // If not, we can generate a high quality QR image via standard fallback or SVG
  const qrCodeSrc =
    ticket.qrCode ||
    ticket.qrCodeUrl ||
    ticket.qr ||
    `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(code)}`

  return (
    <AttendeeLayout>
      <div className="max-w-md mx-auto py-4">
        {/* Top actions */}
        <div className="flex items-center justify-between mb-6 no-print">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-primary-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Events</span>
          </Link>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleShare} icon={Share2}>
              Share
            </Button>
            <Button variant="primary" size="sm" onClick={handlePrint} icon={Printer}>
              Print
            </Button>
          </div>
        </div>

        {/* Ticket Container with Tear-off effect */}
        <div className="relative bg-white rounded-3xl shadow-xl border border-gray-200 overflow-hidden">
          {/* Top Ticket Header Banner */}
          <div className="bg-gradient-to-br from-primary-800 via-primary-700 to-indigo-900 text-white p-6 sm:p-7 relative">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-[11px] font-bold uppercase tracking-widest text-primary-200">
                Official Event Pass
              </span>

              {isCancelled ? (
                <Badge variant="danger" size="sm">Cancelled</Badge>
              ) : isCheckedIn ? (
                <Badge variant="success" size="sm" withDot>Checked In</Badge>
              ) : isWaitlisted ? (
                <Badge variant="info" size="sm" withDot>
                  Waitlisted {ticket.waitlistPosition ? `#${ticket.waitlistPosition}` : ''}
                </Badge>
              ) : (
                <Badge variant="purple" size="sm" withDot>Confirmed</Badge>
              )}
            </div>

            <h1 className="text-xl sm:text-2xl font-black tracking-tight leading-snug mb-3">
              {event?.title || ticket.eventTitle || 'Event Ticket'}
            </h1>

            <div className="space-y-1.5 text-xs text-primary-100">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 shrink-0 text-primary-300" />
                <span>
                  {formatManila(event?.startsAt || event?.startDate || ticket.eventDate, 'MMM d, yyyy · h:mm a')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 shrink-0 text-primary-300" />
                <span className="truncate">
                  {event?.venue || ticket.eventVenue || 'Venue Announced Soon'}
                </span>
              </div>
            </div>
          </div>

          {/* Tear-Off Divider with semi-circles */}
          <div className="relative my-0 py-3 bg-white flex items-center justify-between">
            {/* Left Notch */}
            <div className="absolute -left-3.5 w-7 h-7 bg-gray-50 rounded-full border-r border-gray-200 shadow-inner z-10" />
            {/* Dotted Line */}
            <div className="w-full border-b-2 border-dashed border-gray-200 mx-5" />
            {/* Right Notch */}
            <div className="absolute -right-3.5 w-7 h-7 bg-gray-50 rounded-full border-l border-gray-200 shadow-inner z-10" />
          </div>

          {/* Attendee & QR Section */}
          <div className="px-6 pb-6 pt-2 text-center bg-white">
            {/* Attendee Name */}
            <div className="mb-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Ticket Holder
              </p>
              <h2 className="text-lg font-bold text-gray-900 mt-0.5">
                {ticket.name || ticket.fullName || ticket.attendeeName || 'Guest'}
              </h2>
              <p className="text-xs text-gray-500 font-mono">
                {ticket.email || email || ''}
              </p>
            </div>

            {/* QR Code Container */}
            <div className="inline-block p-4 rounded-2xl bg-white border-2 border-gray-100 shadow-sm mb-3">
              <img
                src={qrCodeSrc}
                alt={`QR code for ticket ${code}`}
                className="w-48 h-48 mx-auto object-contain select-none"
              />
            </div>

            {/* Ticket Code Prominent Display */}
            <div className="mb-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
                Ticket Code
              </p>
              <p className="text-xl font-mono font-black text-primary-700 tracking-widest mt-0.5">
                {code}
              </p>
            </div>

            {/* Status explanation */}
            {isWaitlisted ? (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 font-medium mb-3">
                You are currently on the waitlist. You will be notified if a slot opens up.
              </div>
            ) : isCheckedIn ? (
              <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs text-green-800 font-medium mb-3">
                Ticket has been verified and checked in at the entrance.
              </div>
            ) : null}

            {/* Save tip */}
            <p className="text-xs text-gray-400 leading-relaxed no-print">
              💡 <span className="font-semibold text-gray-500">Save this ticket:</span> Take a screenshot or show this QR code at the check-in gate.
            </p>
          </div>
        </div>
      </div>
    </AttendeeLayout>
  )
}

export default Ticket
