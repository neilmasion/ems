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
  Filter,
  ArrowUpCircle
} from 'lucide-react'
import {
  getRegistrations,
  getStaffEvent,
  exportCSV,
  cancelRegistration,
  undoCheckIn,
  promoteRegistration
} from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import { TableRowsSkeleton } from '../../components/ui/Skeleton'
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
  const [statusFilter, setStatusFilter] = useState('ALL')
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

  // Promote waitlist state
  const [promotingId, setPromotingId] = useState(null)

  // Fetch Event Info
  const { data: eventData } = useQuery({
    queryKey: ['staff', 'event', eventId],
    queryFn: () => getStaffEvent(eventId),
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

  // Count summaries (prefer server summary so search filters don't skew totals)
  const summary = regData?.summary
  const totalCount =
    summary?.total ??
    regData?.total ??
    regData?.count ??
    registrations.length

  const capacity = Number(event?.capacity) || 0
  const registeredCount =
    summary?.confirmed ??
    event?.confirmedCount ??
    event?._count?.registrations ??
    event?.registeredCount ??
    registrations.filter((r) => (r.status || '').toUpperCase() === 'CONFIRMED').length
  const checkedInCount =
    summary?.checkedIn ??
    registrations.filter((r) => r.checkedIn || r.checkedInAt).length

  // Mutations
  const cancelMutation = useMutation({
    mutationFn: (id) => cancelRegistration(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['staff', 'registrations', eventId]
      })
      queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['event', eventId] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
      toast.success('Registration cancelled.')
      setCancelModal({ isOpen: false, registration: null })
    },
    onError: (err) => {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Failed to cancel registration.'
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
      queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] })
      toast.success('Check-in status undone.')
      setUndoModal({ isOpen: false, registration: null })
    },
    onError: (err) => {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Failed to undo check-in.'
      toast.error(msg)
    }
  })

  const promoteMutation = useMutation({
    mutationFn: (id) => promoteRegistration(id),
    onMutate: (id) => setPromotingId(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['staff', 'registrations', eventId]
      })
      queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['event', eventId] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
      toast.success('Attendee promoted to confirmed!')
    },
    onError: (err) => {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Failed to promote attendee.'
      toast.error(msg)
    },
    onSettled: () => setPromotingId(null)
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
      return (
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-400">
          <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" />
          <span>Cancelled</span>
        </span>
      )
    }
    if (status === 'WAITLISTED') {
      return (
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-primary-700 dark:text-primary-400">
          <span className="w-2 h-2 rounded-full bg-primary-600 shrink-0" />
          <span>Waitlist {reg.waitlistPosition ? `#${reg.waitlistPosition}` : ''}</span>
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-green-700 dark:text-green-400">
        <span className="w-2 h-2 rounded-full bg-green-600 shrink-0" />
        <span>Confirmed</span>
      </span>
    )
  }

  // Client-side search & status filtering
  const displayedRegistrations = useMemo(() => {
    const byStatus = registrations.filter((r) => {
      const st = (r.status || 'CONFIRMED').toUpperCase()
      if (statusFilter === 'ALL') return true
      return st === statusFilter
    })

    if (!searchTerm.trim()) return byStatus
    const term = searchTerm.toLowerCase()
    return byStatus.filter(
      (r) =>
        r.name?.toLowerCase().includes(term) ||
        r.fullName?.toLowerCase().includes(term) ||
        r.email?.toLowerCase().includes(term) ||
        (r.ticketCode || r.code)?.toLowerCase().includes(term) ||
        (r.mobile || r.mobileNumber || r.phone)?.includes(term)
    )
  }, [registrations, searchTerm, statusFilter])

  const groupedRegistrations = useMemo(() => {
    const groups = []
    displayedRegistrations.forEach((reg) => {
      const dateLabel =
        formatManila(reg.registeredAt || reg.createdAt, 'MMM d, yyyy') || 'Unknown date'
      const last = groups[groups.length - 1]
      if (last && last.date === dateLabel) {
        last.items.push(reg)
      } else {
        groups.push({ date: dateLabel, items: [reg] })
      }
    })
    return groups
  }, [displayedRegistrations])

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  return (
    <PageShell
      title="Attendees"
      subtitle={event?.title || 'Attendee Management'}
      action={
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportCSV}
            icon={Download}
            className="whitespace-nowrap min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 !px-2.5 sm:!px-3.5"
            aria-label="Export CSV"
            title="Export CSV"
          >
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate(`/staff/events/${eventId}/checkin`)}
            className="whitespace-nowrap min-h-[44px] md:min-h-0"
          >
            <span className="sm:hidden">Check-In</span>
            <span className="hidden sm:inline">Open Check-In</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Top Breadcrumb & Event Summary */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link
                to="/staff/events"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {event?.title || 'Event Attendees'}
              </h2>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Registered
              </p>
              <div className="flex items-baseline gap-1.5 mt-1 tabular-nums">
                <span className="text-2xl font-bold text-slate-900 dark:text-white">
                  {registeredCount}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  of {capacity || '∞'} seats
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2.5">
                <div
                  className="h-full bg-primary-600 rounded-full transition-all duration-300"
                  style={{
                    width: `${
                      capacity > 0
                        ? Math.min(100, Math.round((registeredCount / capacity) * 100))
                        : 0
                    }%`
                  }}
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Checked in
              </p>
              <div className="flex items-baseline gap-1.5 mt-1 tabular-nums">
                <span className="text-2xl font-bold text-slate-900 dark:text-white">
                  {checkedInCount}
                </span>
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  of {registeredCount} registered
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2.5">
                <div
                  className="h-full bg-primary-600 rounded-full transition-all duration-300"
                  style={{
                    width: `${
                      registeredCount > 0
                        ? Math.min(100, Math.round((checkedInCount / registeredCount) * 100))
                        : 0
                    }%`
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-x-auto max-w-full">
            {[
              { key: 'ALL', label: 'All' },
              { key: 'CONFIRMED', label: 'Confirmed' },
              { key: 'WAITLISTED', label: 'Waitlisted' },
              { key: 'CANCELLED', label: 'Cancelled' }
            ].map(({ key, label }) => {
              const active = statusFilter === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(key)
                    setPage(1)
                  }}
                  className={clsx(
                    'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer',
                    active
                      ? 'bg-primary-600 text-white shadow-xs font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Attendee Table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          {isRegLoading ? (
            <div className="px-6 py-2">
              <TableRowsSkeleton rows={5} />
            </div>
          ) : displayedRegistrations.length === 0 ? (
            <div className="text-center py-16 px-4">
              <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800 dark:text-white">
                No attendees found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
                {searchTerm
                  ? `No attendees match "${searchTerm}".`
                  : 'There are currently no registrations recorded for this event.'}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {groupedRegistrations.map((group, groupIdx) => (
                  <div key={`${statusFilter}-${group.date}-${groupIdx}`}>
                    <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-bold text-slate-900 dark:text-white">
                      {group.date}
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {group.items.map((reg) => {
                        const isCheckedIn = Boolean(reg.checkedIn || reg.checkedInAt)
                        const isCancelled = (reg.status || '').toUpperCase() === 'CANCELLED'
                        const isWaitlisted = (reg.status || '').toUpperCase() === 'WAITLISTED'
                        const registeredDate = reg.registeredAt || reg.createdAt

                        return (
                          <div key={reg.id} className="p-4 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 dark:text-white truncate">
                                  {reg.name || reg.fullName}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                  {reg.email}
                                </div>
                                <div className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                                  {reg.mobile || reg.mobileNumber || reg.phone || '—'}
                                </div>
                              </div>
                              <div className="shrink-0">{getStatusBadge(reg)}</div>
                            </div>

                            <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                              <span className="font-mono font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                                {reg.ticketCode || reg.code || '—'}
                              </span>
                              <div className="flex items-center gap-3 tabular-nums">
                                <span className="text-slate-500 dark:text-slate-400">
                                  {registeredDate ? formatManila(registeredDate, 'h:mm a') : '—'}
                                </span>
                                {isCheckedIn && (
                                  <span className="text-green-600 dark:text-green-400 font-semibold inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {formatManila(reg.checkedInAt || reg.updatedAt, 'h:mm a')}
                                  </span>
                                )}
                              </div>
                            </div>

                            {(!isCancelled || isWaitlisted || isCheckedIn) && (
                              <div className="flex items-center gap-2 pt-1">
                                {isWaitlisted && (
                                  <Button
                                    variant="primary"
                                    size="md"
                                    icon={ArrowUpCircle}
                                    isLoading={promotingId === reg.id}
                                    onClick={() => promoteMutation.mutate(reg.id)}
                                    className="flex-1 justify-center min-h-[44px]"
                                  >
                                    Promote
                                  </Button>
                                )}
                                {isCheckedIn && (
                                  <Button
                                    variant="secondary"
                                    size="md"
                                    icon={RotateCcw}
                                    onClick={() =>
                                      setUndoModal({ isOpen: true, registration: reg })
                                    }
                                    className="flex-1 justify-center min-h-[44px]"
                                  >
                                    Undo check-in
                                  </Button>
                                )}
                                {!isCancelled && (
                                  <Button
                                    variant="danger"
                                    size="md"
                                    icon={Trash2}
                                    onClick={() =>
                                      setCancelModal({ isOpen: true, registration: reg })
                                    }
                                    className="flex-1 justify-center min-h-[44px]"
                                  >
                                    Cancel
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-6 py-3.5">Name</th>
                    <th className="px-6 py-3.5">Contact</th>
                    <th className="px-6 py-3.5">Ticket code</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Registered</th>
                    <th className="px-6 py-3.5">Checked in</th>
                    <th className="px-6 py-3.5 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {groupedRegistrations.map((group, groupIdx) => (
                    <React.Fragment key={`${statusFilter}-${group.date}-${groupIdx}`}>
                      <tr className="bg-slate-50/60 dark:bg-slate-800/40">
                        <td
                          colSpan={7}
                          className="px-6 py-2.5 text-xs font-bold text-slate-900 dark:text-white"
                        >
                          {group.date}
                        </td>
                      </tr>
                      {group.items.map((reg) => {
                        const isCheckedIn = Boolean(reg.checkedIn || reg.checkedInAt)
                        const isCancelled =
                          (reg.status || '').toUpperCase() === 'CANCELLED'
                        const isWaitlisted =
                          (reg.status || '').toUpperCase() === 'WAITLISTED'
                        const registeredDate = reg.registeredAt || reg.createdAt

                        return (
                          <tr
                            key={reg.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            {/* Name */}
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {reg.name || reg.fullName}
                              </div>
                            </td>

                            {/* Contact */}
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-xs text-slate-900 dark:text-slate-200">{reg.email}</div>
                              <div className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums mt-0.5">
                                {reg.mobile || reg.mobileNumber || reg.phone || '—'}
                              </div>
                            </td>

                            {/* Ticket Code */}
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className="font-mono text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md">
                                {reg.ticketCode || reg.code || '—'}
                              </span>
                            </td>

                            {/* Status */}
                            <td className="px-6 py-4 whitespace-nowrap">
                              {getStatusBadge(reg)}
                            </td>

                            {/* Registered (time only) */}
                            <td className="px-6 py-4 whitespace-nowrap align-middle">
                              <span className="inline-flex items-center text-xs text-slate-500 dark:text-slate-400 tabular-nums leading-none">
                                {registeredDate ? formatManila(registeredDate, 'h:mm a') : '—'}
                              </span>
                            </td>

                            {/* Checked in */}
                            <td className="px-6 py-4 whitespace-nowrap text-xs tabular-nums">
                              {isCheckedIn ? (
                                <span className="text-green-600 dark:text-green-400 font-semibold inline-flex items-center gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {formatManila(reg.checkedInAt || reg.updatedAt, 'h:mm a')}
                                </span>
                              ) : (
                                <span className="text-slate-400 dark:text-slate-500">—</span>
                              )}
                            </td>

                              {/* Row Actions */}
                              <td className="px-6 py-4 whitespace-nowrap text-right">
                                <div className="flex items-center justify-end gap-2">
                                  {isWaitlisted && (
                                    <button
                                      type="button"
                                      disabled={promotingId === reg.id}
                                      onClick={() => promoteMutation.mutate(reg.id)}
                                      title="Promote to confirmed"
                                      aria-label="Promote to confirmed"
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-primary-50 text-primary-700 hover:bg-primary-100 dark:bg-primary-950/50 dark:text-primary-300 dark:hover:bg-primary-900/60 transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      <ArrowUpCircle className="w-3.5 h-3.5" />
                                      <span>{promotingId === reg.id ? 'Promoting...' : 'Promote'}</span>
                                    </button>
                                  )}

                                  {isCheckedIn && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setUndoModal({
                                        isOpen: true,
                                        registration: reg
                                      })
                                    }
                                    title="Undo check-in"
                                    aria-label="Undo check-in"
                                    className="group relative p-2 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors cursor-pointer"
                                  >
                                    <RotateCcw className="w-4 h-4" />
                                    <span className="pointer-events-none absolute right-full mr-2 top-1/2 -translate-y-1/2 px-2 py-1 rounded-md bg-slate-900 dark:bg-slate-700 text-white text-[11px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-xs">
                                      Undo check-in
                                    </span>
                                  </button>
                                )}

                                {!isCancelled && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCancelModal({
                                        isOpen: true,
                                        registration: reg
                                      })
                                    }
                                    title="Cancel registration"
                                    aria-label="Cancel registration"
                                    className="group relative p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                    <span className="pointer-events-none absolute right-full mr-2 top-1/2 -translate-y-1/2 px-2 py-1 rounded-md bg-slate-900 dark:bg-slate-700 text-white text-[11px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-xs">
                                      Cancel registration
                                    </span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            </>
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
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Are you sure you want to cancel the registration for{' '}
            <span className="font-semibold text-slate-900 dark:text-white">
              {cancelModal.registration?.name ||
                cancelModal.registration?.fullName}
            </span>{' '}
            ({cancelModal.registration?.email})?
          </p>
          <p className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 p-3 rounded-lg border border-red-200 dark:border-red-900/50">
            This will invalidate their ticket pass and release their spot.
          </p>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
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
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Reset check-in status for{' '}
            <span className="font-semibold text-slate-900 dark:text-white">
              {undoModal.registration?.name || undoModal.registration?.fullName}
            </span>
            ? They will need to be scanned again at the gate.
          </p>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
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
