import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Calendar,
  Plus,
  Edit2,
  Users,
  QrCode,
  CheckCircle,
  XCircle,
  AlertTriangle,
  MoreVertical,
  MapPin,
  Clock,
  Search
} from 'lucide-react'
import {
  getStaffEvents,
  createEvent,
  updateEvent,
  updateEventStatus
} from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Modal from '../../components/ui/Modal'
import Input from '../../components/ui/Input'
import toast from 'react-hot-toast'
import clsx from 'clsx'

export const EventManagement = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()

  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('ALL')

  // Modal State for Create / Edit
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [formErrors, setFormErrors] = useState({})
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    venue: '',
    startDate: '',
    endDate: '',
    capacity: 50,
    status: 'DRAFT'
  })

  // Status Change Confirmation Modal State
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    event: null,
    targetStatus: ''
  })

  // Fetch events list
  const { data, isLoading } = useQuery({
    queryKey: ['staff', 'events'],
    queryFn: () => getStaffEvents()
  })

  const events = Array.isArray(data) ? data : data?.events || data?.data || []

  // Check URL query params for ?action=new
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('action') === 'new') {
      openCreateModal()
    }
  }, [location.search])

  // Mutations
  const createMutation = useMutation({
    mutationFn: (newEvent) => createEvent(newEvent),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] })
      toast.success('Event created successfully!')
      closeModal()
    },
    onError: (err) => {
      const msg = err.response?.data?.message || 'Failed to create event.'
      toast.error(msg)
    }
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateEvent(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] })
      toast.success('Event updated successfully!')
      closeModal()
    },
    onError: (err) => {
      const msg = err.response?.data?.message || 'Failed to update event.'
      toast.error(msg)
    }
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => updateEventStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] })
      toast.success(`Event status changed to ${confirmDialog.targetStatus}!`)
      setConfirmDialog({ isOpen: false, event: null, targetStatus: '' })
    },
    onError: (err) => {
      const msg = err.response?.data?.message || 'Failed to update status.'
      toast.error(msg)
    }
  })

  // Format date to YYYY-MM-DDTHH:mm for datetime-local input
  const toDateTimeLocal = (dateStr) => {
    if (!dateStr) return ''
    try {
      const date = new Date(dateStr)
      const offset = date.getTimezoneOffset() * 60000
      const localISOTime = new Date(date.getTime() - offset).toISOString().slice(0, 16)
      return localISOTime
    } catch {
      return ''
    }
  }

  const openCreateModal = () => {
    setEditingEvent(null)
    setFormData({
      title: '',
      description: '',
      venue: '',
      startDate: '',
      endDate: '',
      capacity: 50,
      status: 'DRAFT'
    })
    setFormErrors({})
    setIsModalOpen(true)
  }

  const openEditModal = (event) => {
    setEditingEvent(event)
    setFormData({
      title: event.title || '',
      description: event.description || '',
      venue: event.venue || '',
      startDate: toDateTimeLocal(event.startsAt || event.startDate),
      endDate: toDateTimeLocal(event.endsAt || event.endDate),
      capacity: event.capacity || 50,
      status: (event.status || 'draft').toLowerCase()
    })
    setFormErrors({})
    setIsModalOpen(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setEditingEvent(null)
    setFormErrors({})
  }

  const validateForm = () => {
    const errors = {}
    if (!formData.title.trim()) {
      errors.title = 'Title is required'
    }
    if (!formData.venue.trim()) {
      errors.venue = 'Venue is required'
    }
    if (!formData.startDate) {
      errors.startDate = 'Start date and time are required'
    }
    if (!formData.endDate) {
      errors.endDate = 'End date and time are required'
    } else if (
      formData.startDate &&
      new Date(formData.endDate) <= new Date(formData.startDate)
    ) {
      errors.endDate = 'End date must be after the start date'
    }
    if (Number(formData.capacity) <= 0) {
      errors.capacity = 'Capacity must be greater than 0'
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    if (!validateForm()) return

    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      venue: formData.venue.trim(),
      capacity: Number(formData.capacity),
      startsAt: new Date(formData.startDate).toISOString(),
      endsAt: new Date(formData.endDate).toISOString(),
      status: (formData.status || 'draft').toLowerCase()
    }

    if (editingEvent) {
      updateMutation.mutate({ id: editingEvent.id, data: payload })
    } else {
      createMutation.mutate(payload)
    }
  }

  const handleConfirmStatusChange = () => {
    if (!confirmDialog.event || !confirmDialog.targetStatus) return
    statusMutation.mutate({
      id: confirmDialog.event.id,
      status: confirmDialog.targetStatus
    })
  }

  const getStatusBadge = (status = 'DRAFT') => {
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

  // Filter events
  const filteredEvents = events.filter((ev) => {
    const matchesSearch =
      searchTerm.trim() === '' ||
      ev.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ev.venue?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesStatus =
      filterStatus === 'ALL' ||
      ev.status?.toUpperCase() === filterStatus.toUpperCase()

    return matchesSearch && matchesStatus
  })

  return (
    <PageShell
      title="Event Management"
      subtitle="Create, configure, and monitor your organization's events"
      action={
        <Button onClick={openCreateModal} icon={Plus} size="sm">
          Add Event
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Filters and Search Bar */}
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="w-full sm:w-80">
            <Input
              type="text"
              placeholder="Search events by title or venue..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              icon={Search}
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
            {['ALL', 'PUBLISHED', 'DRAFT', 'CLOSED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={clsx(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors uppercase tracking-wider',
                  filterStatus === st
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                )}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Events Table */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500 animate-pulse">
              Loading events...
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="text-center py-16 px-4">
              <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-gray-800">No events found</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1 mb-6">
                {searchTerm || filterStatus !== 'ALL'
                  ? 'No events match your current filter criteria.'
                  : 'Get started by creating your first event.'}
              </p>
              <Button onClick={openCreateModal} icon={Plus} size="sm">
                Add Event
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-600">
                <thead className="bg-gray-50 text-[11px] uppercase font-bold text-gray-400 tracking-wider border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-4">Event Info</th>
                    <th className="px-6 py-4">Date & Time</th>
                    <th className="px-6 py-4">Capacity</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredEvents.map((event) => {
                    const capacity = Number(event.capacity) || 0
                    const regCount =
                      event._count?.registrations ??
                      event.registeredCount ??
                      event.attendeesCount ??
                      (Array.isArray(event.registrations)
                        ? event.registrations.length
                        : 0)

                    return (
                      <tr key={event.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold text-gray-900">
                            {event.title}
                          </div>
                          <div className="text-xs text-gray-400 flex items-center gap-1.5 mt-0.5">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>{event.venue || 'TBA'}</span>
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-xs text-gray-900 font-medium">
                            {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy')}
                          </div>
                          <div className="text-[11px] text-gray-400">
                            {formatManila(event.startsAt || event.startDate, 'h:mm a')} –{' '}
                            {formatManila(event.endsAt || event.endDate, 'h:mm a')}
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="font-semibold text-gray-900">
                            {regCount}
                          </span>
                          <span className="text-gray-400"> / {capacity || '∞'}</span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          {getStatusBadge(event.status)}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Edit Button */}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditModal(event)}
                              icon={Edit2}
                              title="Edit event"
                            >
                              Edit
                            </Button>

                            {/* View Attendees */}
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                navigate(`/staff/events/${event.id}/attendees`)
                              }
                              icon={Users}
                            >
                              Attendees
                            </Button>

                            {/* Check In */}
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                navigate(`/staff/events/${event.id}/checkin`)
                              }
                              icon={QrCode}
                            >
                              Check In
                            </Button>

                            {/* Status Toggles */}
                            {event.status?.toUpperCase() === 'DRAFT' && (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() =>
                                  setConfirmDialog({
                                    isOpen: true,
                                    event,
                                    targetStatus: 'PUBLISHED'
                                  })
                                }
                              >
                                Publish
                              </Button>
                            )}

                            {event.status?.toUpperCase() === 'PUBLISHED' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-amber-600 hover:bg-amber-50"
                                onClick={() =>
                                  setConfirmDialog({
                                    isOpen: true,
                                    event,
                                    targetStatus: 'CLOSED'
                                  })
                                }
                              >
                                Close
                              </Button>
                            )}

                            {event.status?.toUpperCase() === 'CLOSED' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-green-600 hover:bg-green-50"
                                onClick={() =>
                                  setConfirmDialog({
                                    isOpen: true,
                                    event,
                                    targetStatus: 'PUBLISHED'
                                  })
                                }
                              >
                                Reopen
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
        </div>
      </div>

      {/* Create / Edit Event Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingEvent ? 'Edit Event' : 'Create New Event'}
        description={
          editingEvent
            ? 'Update the event details, venue, date/time, or capacity.'
            : 'Fill in the information below to schedule and announce a new event.'
        }
        size="lg"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <Input
            label="Event Title"
            name="title"
            required
            placeholder="e.g. Annual Tech Summit 2026"
            value={formData.title}
            onChange={(e) => {
              setFormData({ ...formData, title: e.target.value })
              setFormErrors({ ...formErrors, title: '' })
            }}
            error={formErrors.title}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              placeholder="Provide a detailed overview of the agenda, speakers, requirements..."
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
            />
          </div>

          <Input
            label="Venue / Location"
            name="venue"
            required
            placeholder="e.g. Grand Ballroom, Manila Hotel or Online"
            value={formData.venue}
            onChange={(e) => {
              setFormData({ ...formData, venue: e.target.value })
              setFormErrors({ ...formErrors, venue: '' })
            }}
            error={formErrors.venue}
            icon={MapPin}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Start Date & Time"
              name="startDate"
              type="datetime-local"
              required
              value={formData.startDate}
              onChange={(e) => {
                setFormData({ ...formData, startDate: e.target.value })
                setFormErrors({ ...formErrors, startDate: '', endDate: '' })
              }}
              error={formErrors.startDate}
            />

            <Input
              label="End Date & Time"
              name="endDate"
              type="datetime-local"
              required
              value={formData.endDate}
              onChange={(e) => {
                setFormData({ ...formData, endDate: e.target.value })
                setFormErrors({ ...formErrors, endDate: '' })
              }}
              error={formErrors.endDate}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Attendee Capacity"
              name="capacity"
              type="number"
              min="1"
              required
              value={formData.capacity}
              onChange={(e) => {
                setFormData({ ...formData, capacity: e.target.value })
                setFormErrors({ ...formErrors, capacity: '' })
              }}
              error={formErrors.capacity}
              helperText="Maximum allowed registered attendees."
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Initial Status
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({ ...formData, status: e.target.value })
                }
                className="w-full rounded-lg border border-gray-300 py-2.5 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="DRAFT">Draft (Unlisted)</option>
                <option value="PUBLISHED">Published (Open)</option>
                <option value="CLOSED">Closed (Archived)</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
            <Button variant="secondary" onClick={closeModal}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={createMutation.isPending || updateMutation.isPending}
            >
              {editingEvent ? 'Save Changes' : 'Create Event'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Status Change Confirmation Dialog */}
      <Modal
        isOpen={confirmDialog.isOpen}
        onClose={() =>
          setConfirmDialog({ isOpen: false, event: null, targetStatus: '' })
        }
        title="Confirm Status Change"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Are you sure you want to change the status of{' '}
            <span className="font-semibold text-gray-900">
              "{confirmDialog.event?.title}"
            </span>{' '}
            to{' '}
            <span className="font-bold uppercase text-primary-700">
              {confirmDialog.targetStatus}
            </span>
            ?
          </p>

          {confirmDialog.targetStatus === 'CLOSED' && (
            <p className="text-xs text-amber-700 bg-amber-50 p-3 rounded-lg border border-amber-200">
              Closing this event will stop any new public registrations immediately.
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                setConfirmDialog({ isOpen: false, event: null, targetStatus: '' })
              }
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={statusMutation.isPending}
              onClick={handleConfirmStatusChange}
            >
              Confirm
            </Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  )
}

export default EventManagement
