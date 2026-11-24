import React, { useState, useMemo } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Download,
  Search,
  ArrowLeft,
  Users,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Trash2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Filter
} from 'lucide-react'
import {
  getRegistrations,
  getEvent,
  exportCSV,
  cancelRegistration,
  undoCheckIn,
  promoteRegistration
} from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import toast from 'react-hot-toast'
import clsx from 'clsx'

export const AttendeeList = () => {
  const { id: eventId } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [searchTerm, setSearchTerm] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 15

  // Cancel dialog state
  const [cancelModal, setCancelModal] = useState({
    isOpen: false,
    registration: null
  })

  // Undo check-in dialog state
  const [undoModal, setUndoModal] = useState({
    isOpen: false,
    registration: null
  })

  // Fetch Event Info
  const { data: eventData } = useQuery({
    queryKey: ['event', eventId],
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId)
  })

  const event = eventData?.event || eventData?.data || eventData

  // Fetch Registrations
  const {
    data: regData,
    isLoading: isRegLoading,
    refetch
  } = useQuery({
    queryKey: ['staff', 'registrations', eventId, searchTerm, page],
    queryFn: () => getRegistrations(eventId, searchTerm, page, pageSize),
    enabled: Boolean(eventId)
  })

  // Normalize list
  const registrations = useMemo(() => {
    if (!regData) return []
    if (Array.isArray(regData)) return regData
    if (Array.isArray(regData.registrations)) return regData.registrations
    if (Array.isArray(regData.data)) return regData.data
    return []
  }, [regData])

  // Count summaries
  const totalCount =
    regData?.total ??
    regData?.count ??
    registrations.length

  const capacity = Number(event?.capacity) || 0
  const registeredCount =
    event?._count?.registrations ??
    event?.registeredCount ??
    registrations.length
  const checkedInCount = registrations.filter(
    (r) => r.checkedIn || r.checkedInAt
  ).length

  // Mutations
  const cancelMutation = useMutation({
    mutationFn: (id) => cancelRegistration(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['staff', 'registrations', eventId]
      })
      queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
      toast.success('Registration cancelled.')
      setCancelModal({ isOpen: false, registration: null })
    },
    onError: (err) => {
      const msg = err.response?.data?.message || 'Failed to cancel registration.'
      toast.error(msg)
    }
  })

  const undoMutation = useMutation({
    mutationFn: (registrationId) => undoCheckIn(eventId, registrationId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['staff', 'registrations', eventId]
      })
      queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
      toast.success('Check-in status undone.')
      setUndoModal({ isOpen: false, registration: null })
    },
    onError: (err) => {
      const msg = err.response?.data?.message || 'Failed to undo check-in.'
      toast.error(msg)
    }
  })

  const handleExportCSV = async () => {
    try {
      toast.loading('Generating CSV export...', { id: 'csv-export' })
      await exportCSV(eventId, event?.title || 'event')
      toast.success('CSV downloaded successfully!', { id: 'csv-export' })
    } catch (err) {
      toast.error('Failed to export CSV.', { id: 'csv-export' })
    }
  }

  const getStatusBadge = (reg) => {
    const status = (reg.status || 'CONFIRMED').toUpperCase()
    if (status === 'CANCELLED') {
      return <Badge variant="danger">Cancelled</Badge>
    }
    if (status === 'WAITLISTED') {
      return (
        <Badge variant="info">
          Waitlist {reg.waitlistPosition ? `#${reg.waitlistPosition}` : ''}
        </Badge>
      )
    }
    return <Badge variant="success">Confirmed</Badge>
  }

  // Client-side search filtering fallback if API doesn't filter server-side
  const displayedRegistrations = useMemo(() => {
    if (!searchTerm.trim()) return registrations
    const term = searchTerm.toLowerCase()
    return registrations.filter(
      (r) =>
        r.name?.toLowerCase().includes(term) ||
        r.fullName?.toLowerCase().includes(term) ||
        r.email?.toLowerCase().includes(term) ||
        (r.ticketCode || r.code)?.toLowerCase().includes(term) ||
        (r.mobile || r.mobileNumber || r.phone)?.includes(term)
    )
  }, [registrations, searchTerm])

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  return (
    <PageShell
      title="Attendees"
      subtitle={event?.title || 'Attendee Management'}
      action={
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportCSV}
            icon={Download}
          >
            Export CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate(`/staff/events/${eventId}/checkin`)}
          >
            Open Check-In
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Top Breadcrumb & Event Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-gray-200 shadow-xs">
          <div className="flex items-center gap-3">
            <Link
              to="/staff/events"
              className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h2 className="text-lg font-bold text-gray-900 leading-tight">
                {event?.title || 'Event Attendees'}
              </h2>
              {/* Summary Requirement: "12/30 Registered · 8/12 Checked In" */}
              <p className="text-xs font-semibold text-primary-700 mt-0.5">
                {registeredCount}/{capacity || '∞'} Registered · {checkedInCount}/
                {registeredCount} Checked In
              </p>
            </div>
          </div>

          {/* Search Box */}
          <div className="w-full sm:w-80">
            <Input
              type="text"
              placeholder="Search by name, email, ticket code..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setPage(1)
              }}
              icon={Search}
            />
          </div>
        </div>

        {/* Attendee Table */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          {isRegLoading ? (
            <div className="p-12 text-center text-gray-500 animate-pulse">
              Loading attendee list...
            </div>
          ) : displayedRegistrations.length === 0 ? (
            <div className="text-center py-16 px-4">
              <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-gray-800">
                No attendees found
              </h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                {searchTerm
                  ? `No attendees match "${searchTerm}".`
                  : 'There are currently no registrations recorded for this event.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-600">
                <thead className="bg-gray-50 text-[11px] uppercase font-bold text-gray-400 tracking-wider border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-4">Name</th>
                    <th className="px-6 py-4">Contact Info</th>
                    <th className="px-6 py-4">Ticket Code</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Registered At</th>
                    <th className="px-6 py-4">Checked In</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {displayedRegistrations.map((reg) => {
                    const isCheckedIn = Boolean(reg.checkedIn || reg.checkedInAt)
                    const isCancelled =
                      (reg.status || '').toUpperCase() === 'CANCELLED'

                    return (
                      <tr
                        key={reg.id}
                        className={clsx(
                          'hover:bg-gray-50/80 transition-colors',
                          isCancelled && 'opacity-60 bg-gray-50/30'
                        )}
                      >
                        {/* Name */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="font-bold text-gray-900">
                            {reg.name || reg.fullName}
                          </div>
                        </td>

                        {/* Contact */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-xs text-gray-900">{reg.email}</div>
                          <div className="text-[11px] text-gray-400 font-mono">
                            {reg.mobile || reg.mobileNumber || reg.phone || '—'}
                          </div>
                        </td>

                        {/* Ticket Code */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="font-mono text-xs font-bold text-primary-700 bg-primary-50 px-2 py-1 rounded-md border border-primary-100">
                            {reg.ticketCode || reg.code || '—'}
                          </span>
                        </td>

                        {/* Status Badge */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          {getStatusBadge(reg)}
                        </td>

                        {/* Registered At */}
                        <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500">
                          {formatManila(reg.createdAt, 'MMM d, yyyy h:mm a')}
                        </td>

                        {/* Checked In Time or "—" */}
                        <td className="px-6 py-4 whitespace-nowrap text-xs">
                          {isCheckedIn ? (
                            <span className="text-green-600 font-semibold flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {formatManila(reg.checkedInAt || reg.updatedAt, 'h:mm a')}
                            </span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>

                        {/* Row Actions */}
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-2">
                            {/* Undo Check-In (only shown when checked in) */}
                            {isCheckedIn && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-amber-600 hover:bg-amber-50"
                                onClick={() =>
                                  setUndoModal({
                                    isOpen: true,
                                    registration: reg
                                  })
                                }
                                icon={RotateCcw}
                                title="Undo Check-In"
                              >
                                Undo
                              </Button>
                            )}

                            {/* Cancel Registration (only if not cancelled) */}
                            {!isCancelled && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:bg-red-50"
                                onClick={() =>
                                  setCancelModal({
                                    isOpen: true,
                                    registration: reg
                                  })
                                }
                                icon={Trash2}
                                title="Cancel Registration"
                              >
                                Cancel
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
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
              <span className="text-xs text-gray-500">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  icon={ChevronLeft}
                >
                  Prev
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  iconRight={ChevronRight}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cancel Registration Confirmation Modal */}
      <Modal
        isOpen={cancelModal.isOpen}
        onClose={() => setCancelModal({ isOpen: false, registration: null })}
        title="Cancel Registration"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Are you sure you want to cancel the registration for{' '}
            <span className="font-semibold text-gray-900">
              {cancelModal.registration?.name ||
                cancelModal.registration?.fullName}
            </span>{' '}
            ({cancelModal.registration?.email})?
          </p>
          <p className="text-xs text-red-600 bg-red-50 p-3 rounded-lg border border-red-200">
            This will invalidate their ticket pass and release their spot.
          </p>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setCancelModal({ isOpen: false, registration: null })
              }
            >
              Close
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={cancelMutation.isPending}
              onClick={() =>
                cancelMutation.mutate(cancelModal.registration.id)
              }
            >
              Cancel Registration
            </Button>
          </div>
        </div>
      </Modal>

      {/* Undo Check-In Confirmation Modal */}
      <Modal
        isOpen={undoModal.isOpen}
        onClose={() => setUndoModal({ isOpen: false, registration: null })}
        title="Undo Check-In"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Reset check-in status for{' '}
            <span className="font-semibold text-gray-900">
              {undoModal.registration?.name || undoModal.registration?.fullName}
            </span>
            ? They will need to be scanned again at the gate.
          </p>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setUndoModal({ isOpen: false, registration: null })}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={undoMutation.isPending}
              onClick={() => undoMutation.mutate(undoModal.registration.id)}
            >
              Confirm Undo
            </Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  )
}

export default AttendeeList
