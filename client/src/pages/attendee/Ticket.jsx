import React from 'react'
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
  QrCode,
  Copy
} from 'lucide-react'
import { getTicketByCode, lookupTicket } from '../../lib/api'
import { formatManila } from '../../lib/date'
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
  // Backend provides qrDataURL at top-level (or nested on ticket)
  const qrCodeSrc =
    data?.qrDataURL ||
    data?.qrCode ||
    ticket.qrDataURL ||
    ticket.qrCode ||
    ticket.qrCodeUrl ||
    ticket.qr ||
    `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(code)}`

  const handleCopyCode = () => {
    navigator.clipboard.writeText(code)
    toast.success('Ticket code copied!')
  }

  return (
    <AttendeeLayout>
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Top actions */}
        <div className="flex items-center justify-between no-print">
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-primary-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to events</span>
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

        {/* Physical-Style White Event Ticket (matching reference) */}
        <div className="relative bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden flex flex-col md:flex-row">
          {/* Left Main Ticket Body */}
          <div className="flex-1 p-6 sm:p-8 flex flex-col justify-between min-h-[240px]">
            <div>
              <div className="flex items-start justify-between gap-3 mb-2">
                <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-slate-950 leading-tight">
                  {event?.title || ticket.eventTitle || 'Event Ticket'}
                </h1>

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

              <div className="font-mono text-xs sm:text-sm text-slate-700 uppercase tracking-wide space-y-0.5 mt-3 tabular-nums">
                <p>
                  {formatManila(event?.startsAt || event?.startDate || ticket.eventDate, 'MMM d, yyyy · h:mm a')}
                  {(event?.endsAt || event?.endDate) && ` – ${formatManila(event.endsAt || event.endDate, 'h:mm a')}`}
                </p>
                <p className="text-slate-600">
                  {event?.venue || ticket.eventVenue || 'Venue Announced Soon'}
                </p>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-slate-100 font-mono text-xs uppercase tracking-wider text-slate-700 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900">
                  {ticket.name || ticket.fullName || ticket.attendeeName || 'Guest'}
                </p>
                <p className="text-[11px] text-slate-500 normal-case">
                  {ticket.email || email || ''}
                </p>
              </div>
              <span className="text-xs font-bold text-slate-900">
                GENERAL ADMISSION · FREE
              </span>
            </div>
          </div>

          {/* Perforated Divider with Rotated Ticket Code */}
          <div className="relative flex md:flex-col items-center justify-center border-t-2 md:border-t-0 md:border-l-2 border-dashed border-slate-300 md:w-10 py-2 md:py-0">
            <div className="hidden md:block absolute -top-3 -left-3 w-6 h-6 rounded-full bg-[#f4f7fe] border-b border-slate-300" />
            <div className="hidden md:block absolute -bottom-3 -left-3 w-6 h-6 rounded-full bg-[#f4f7fe] border-t border-slate-300" />
            <span className="font-mono text-[11px] font-bold tracking-[0.2em] text-slate-500 md:-rotate-90 whitespace-nowrap select-all">
              {code}
            </span>
          </div>

          {/* Right White QR Stub */}
          <div className="md:w-64 p-6 flex flex-col items-center justify-center text-center bg-white">
            <img
              src={qrCodeSrc}
              alt={`QR code for ticket ${code}`}
              className="w-40 h-40 object-contain select-none mb-2.5"
            />
            <button
              type="button"
              onClick={handleCopyCode}
              title="Copy ticket code"
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-[0.18em] text-slate-900 hover:text-primary-600 transition-colors cursor-pointer"
            >
              <span>{code}</span>
              <Copy className="w-3 h-3 text-slate-400" />
            </button>
          </div>
        </div>

        {/* Status notice (only shown if waitlisted or checked in) */}
        {isWaitlisted && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 font-medium text-center">
            You are currently on the waitlist. You will be notified if a slot opens up.
          </div>
        )}
        {isCheckedIn && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs text-green-800 font-medium text-center">
            Ticket has been verified and checked in at the entrance.
          </div>
        )}
      </div>
    </AttendeeLayout>
  )
}

export default Ticket
