import React, { useState } from 'react'
import { useParams, useLocation, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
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
  Copy,
  XCircle
} from 'lucide-react'
import { getTicketByCode, lookupTicket, cancelTicketByAttendee } from '../../lib/api'
import { formatManila } from '../../lib/date'
import AttendeeLayout from '../../components/layout/AttendeeLayout'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Modal from '../../components/ui/Modal'
import toast from 'react-hot-toast'

export const Ticket = () => {
  const { code } = useParams()
  const location = useLocation()
  const queryClient = useQueryClient()
  const email = location.state?.email
  const [showCancelModal, setShowCancelModal] = useState(false)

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

  const attendeeEmail = ticket?.email || email || ''

  const cancelMutation = useMutation({
    mutationFn: () => cancelTicketByAttendee(code, attendeeEmail),
    onSuccess: () => {
      toast.success('Registration cancelled')
      setShowCancelModal(false)
      queryClient.invalidateQueries({ queryKey: ['ticket', code] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || err.response?.data?.message || 'Failed to cancel registration')
    }
  })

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
            {!isCancelled && !isCheckedIn && attendeeEmail && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setShowCancelModal(true)}
                icon={XCircle}
              >
                Cancel
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={handleShare} icon={Share2}>
              Share
            </Button>
            {!isWaitlisted && !isCancelled && (
              <Button variant="primary" size="sm" onClick={handlePrint} icon={Printer}>
                Print
              </Button>
            )}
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

          {/* Right QR Stub (only active for confirmed / checked-in passes) */}
          <div className="md:w-64 p-6 flex flex-col items-center justify-center text-center bg-white">
            {isWaitlisted ? (
              <div className="w-40 h-40 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/70 flex flex-col items-center justify-center p-4 mb-2.5 text-amber-800">
                <Clock3 className="w-8 h-8 mb-2 text-amber-600" />
                <p className="text-xs font-bold leading-snug">
                  Waitlist #{ticket.waitlistPosition || '?'}
                </p>
                <p className="text-[11px] text-amber-700 mt-1 leading-tight">
                  No QR pass until confirmed
                </p>
              </div>
            ) : isCancelled ? (
              <div className="w-40 h-40 rounded-2xl border-2 border-dashed border-red-300 bg-red-50/70 flex flex-col items-center justify-center p-4 mb-2.5 text-red-700">
                <XCircle className="w-8 h-8 mb-2 text-red-500" />
                <p className="text-xs font-bold">Cancelled</p>
                <p className="text-[11px] text-red-600 mt-1 leading-tight">
                  This ticket is void
                </p>
              </div>
            ) : (
              <img
                src={qrCodeSrc}
                alt={`QR code for ticket ${code}`}
                className="w-40 h-40 object-contain select-none mb-2.5"
              />
            )}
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

        {/* Status notice */}
        {isWaitlisted && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 font-medium text-center">
            You are #{ticket.waitlistPosition || '?'} on the waitlist. Waitlisted registrations do not grant door entry until promoted by staff.
          </div>
        )}
        {isCancelled && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 font-medium text-center">
            This registration has been cancelled and cannot be used for event check-in.
          </div>
        )}
        {isCheckedIn && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs text-green-800 font-medium text-center">
            Ticket has been verified and checked in at the entrance.
          </div>
        )}
      </div>

      {/* Attendee Self-Cancel Confirmation Modal */}
      <Modal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        title="Cancel Registration"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Are you sure you want to cancel your registration for{' '}
            <span className="font-semibold text-slate-900 dark:text-white">
              {event?.title || 'this event'}
            </span>
            ?
          </p>
          <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 p-3 rounded-lg border border-red-200 dark:border-red-900/50">
            Your ticket code ({code}) will be invalidated and your spot will be released.
          </p>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowCancelModal(false)}
            >
              Keep Ticket
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              Confirm Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </AttendeeLayout>
  )
}

export default Ticket
