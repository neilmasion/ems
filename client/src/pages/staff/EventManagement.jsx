import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Calendar,
  Plus,
  Pencil,
  Users,
  QrCode,
  CheckCircle,
  XCircle,
  AlertTriangle,
  MapPin,
  Search,
  ImagePlus,
  Trash2
} from 'lucide-react'
import {
  getStaffEvents,
  createEvent,
  updateEvent,
  updateEventStatus
} from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import { TableRowsSkeleton } from '../../components/ui/Skeleton'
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
  const [publishingId, setPublishingId] = useState(null)

  // Modal State for Create / Edit
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [formErrors, setFormErrors] = useState({})
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    imageUrl: '',
    venue: '',
    startDate: '',
    endDate: '',
    capacity: 50,
    status: 'draft'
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
      const msg =
        err.response?.data?.error ||
        err.response?.data?.details?.[0]?.message ||
        err.response?.data?.message ||
        'Failed to create event.'
      setFormErrors((prev) => ({ ...prev, submit: msg }))
      toast.error(msg)
    }
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateEvent(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
      toast.success('Event updated successfully!')
      closeModal()
    },
    onError: (err) => {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.details?.[0]?.message ||
        err.response?.data?.message ||
        'Failed to update event.'
      setFormErrors((prev) => ({ ...prev, submit: msg }))
      toast.error(msg)
    }
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => updateEventStatus(id, String(status).toLowerCase()),
    onMutate: ({ id, status }) => {
      if (String(status).toLowerCase() === 'published') {
        setPublishingId(id)
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
      queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
      toast.success(`Event ${String(variables.status).toLowerCase()}!`)
      setConfirmDialog({ isOpen: false, event: null, targetStatus: '' })
    },
    onError: (err) => {
      const msg = err.response?.data?.error || err.response?.data?.message || 'Failed to update status.'
      toast.error(msg)
    },
    onSettled: () => setPublishingId(null)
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
      imageUrl: '',
      venue: '',
      startDate: '',
      endDate: '',
      capacity: 50,
      status: 'draft'
    })
    setFormErrors({})
    setIsModalOpen(true)
  }

  const openEditModal = (event) => {
    setEditingEvent(event)
    setFormData({
      title: event.title || '',
      description: event.description || '',
      imageUrl: event.imageUrl || '',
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

  const handleImageAttachment = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file (PNG, JPG, WebP).')
      return
    }

    if (file.size > 8 * 1024 * 1024) {
      toast.error('Image file is too large (max 8 MB).')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const maxWidth = 1200
        const scale = img.width > maxWidth ? maxWidth / img.width : 1
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82)
        setFormData((prev) => ({ ...prev, imageUrl: compressedDataUrl }))
      }
      img.onerror = () => {
        toast.error('Could not read the selected image.')
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
    e.target.value = ''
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
      imageUrl: formData.imageUrl?.trim() || null,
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

  const isPastEvent = (ev) => {
    const endVal = ev.endsAt || ev.endDate || ev.startsAt || ev.startDate
    return endVal ? new Date(endVal) < new Date() : false
  }

  const filterCounts = {
    ALL: events.filter((e) => !isPastEvent(e)).length,
    PUBLISHED: events.filter((e) => e.status?.toUpperCase() === 'PUBLISHED' && !isPastEvent(e)).length,
    DRAFT: events.filter((e) => e.status?.toUpperCase() === 'DRAFT' && !isPastEvent(e)).length,
    PAST: events.filter((e) => isPastEvent(e)).length,
    CLOSED: events.filter((e) => e.status?.toUpperCase() === 'CLOSED' && !isPastEvent(e)).length,
    CANCELLED: events.filter((e) => e.status?.toUpperCase() === 'CANCELLED' && !isPastEvent(e)).length
  }

  // Filter events
  const filteredEvents = events.filter((ev) => {
    const matchesSearch =
      searchTerm.trim() === '' ||
      ev.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ev.venue?.toLowerCase().includes(searchTerm.toLowerCase())

    const past = isPastEvent(ev)
    const matchesStatus =
      filterStatus === 'PAST'
        ? past
        : filterStatus === 'ALL'
        ? !past
        : !past && ev.status?.toUpperCase() === filterStatus.toUpperCase()

    return matchesSearch && matchesStatus
  })

  return (
    <PageShell
      title="Events"
      action={
        <Button
          onClick={openCreateModal}
          icon={Plus}
          size="sm"
          className="min-h-[44px] md:min-h-0 whitespace-nowrap"
        >
          Create event
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Filters and Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by title or venue"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-x-auto max-w-full [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {[
              { key: 'ALL', label: 'All' },
              { key: 'PUBLISHED', label: 'Published' },
              { key: 'DRAFT', label: 'Draft' },
              { key: 'PAST', label: 'Past' },
              { key: 'CLOSED', label: 'Closed' },
              { key: 'CANCELLED', label: 'Cancelled' }
            ].map(({ key, label }) => {
              const active = filterStatus === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterStatus(key)}
                  className={clsx(
                    'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 tabular-nums',
                    active
                      ? 'bg-primary-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  <span>{label}</span>
                  <span className={active ? 'text-white/90' : 'text-slate-400 dark:text-slate-500'}>
                    {filterCounts[key]}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Events Table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="px-6 py-2">
              <TableRowsSkeleton rows={5} />
            </div>
          ) : filteredEvents.length === 0 ? (
            <div className="text-center py-16 px-4">
              <Calendar className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800 dark:text-white">
                {filterStatus === 'PAST' ? 'No past events' : 'No events found'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1 mb-5">
                {searchTerm || filterStatus !== 'ALL'
                  ? 'No events match your current filter criteria.'
                  : 'Get started by creating your first event.'}
              </p>
              {filterStatus === 'ALL' && !searchTerm && (
                <Button onClick={openCreateModal} icon={Plus} size="sm">
                  Create event
                </Button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {filteredEvents.map((event) => {
                  const capacity = Number(event.capacity) || 0
                  const regCount =
                    event.counts?.confirmed ??
                    event._count?.registrations ??
                    event.registeredCount ??
                    event.attendeesCount ??
                    (Array.isArray(event.registrations)
                      ? event.registrations.length
                      : 0)
                  const isDraft = event.status?.toUpperCase() === 'DRAFT'
                  const past = isPastEvent(event)

                  return (
                    <div key={event.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white leading-snug">
                            {event.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{event.venue || 'TBA'}</span>
                          </div>
                        </div>
                        <div className="shrink-0">
                          {past ? <Badge variant="gray">Past</Badge> : getStatusBadge(event.status)}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 text-xs pt-0.5">
                        <div>
                          <span className="font-medium text-slate-900 dark:text-white">
                            {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy')}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500 mx-1.5">·</span>
                          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatManila(event.startsAt || event.startDate, 'h:mm a')} –{' '}
                            {formatManila(event.endsAt || event.endDate, 'h:mm a')}
                          </span>
                        </div>
                        <div className="shrink-0 tabular-nums">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {regCount}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">
                            {' '}/ {capacity || '∞'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        {isDraft ? (
                          <Button
                            variant="primary"
                            size="md"
                            isLoading={publishingId === event.id}
                            onClick={() =>
                              statusMutation.mutate({
                                id: event.id,
                                status: 'published'
                              })
                            }
                            className="flex-1 justify-center min-h-[44px]"
                          >
                            Publish
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="md"
                            icon={QrCode}
                            onClick={() =>
                              navigate(`/staff/events/${event.id}/checkin`)
                            }
                            className="flex-1 justify-center min-h-[44px]"
                          >
                            Check in
                          </Button>
                        )}

                        <Button
                          variant="secondary"
                          size="md"
                          icon={Users}
                          onClick={() =>
                            navigate(`/staff/events/${event.id}/attendees`)
                          }
                          className="flex-1 justify-center min-h-[44px]"
                        >
                          Attendees
                        </Button>

                        <button
                          type="button"
                          onClick={() => openEditModal(event)}
                          title="Edit event"
                          aria-label={`Edit ${event.title}`}
                          className="w-11 h-11 shrink-0 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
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
                    <th className="px-6 py-3.5">Event</th>
                    <th className="px-6 py-3.5">Date &amp; Time</th>
                    <th className="px-6 py-3.5">Registered</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredEvents.map((event) => {
                    const capacity = Number(event.capacity) || 0
                    const regCount =
                      event.counts?.confirmed ??
                      event._count?.registrations ??
                      event.registeredCount ??
                      event.attendeesCount ??
                      (Array.isArray(event.registrations)
                        ? event.registrations.length
                        : 0)
                    const isDraft = event.status?.toUpperCase() === 'DRAFT'
                    const past = isPastEvent(event)

                    return (
                      <tr
                        key={event.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {event.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>{event.venue || 'TBA'}</span>
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-xs text-slate-900 dark:text-white font-medium">
                            {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy')}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            {formatManila(event.startsAt || event.startDate, 'h:mm a')} –{' '}
                            {formatManila(event.endsAt || event.endDate, 'h:mm a')}
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap tabular-nums">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {regCount}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">
                            {' '}/ {capacity || '∞'}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          {past ? <Badge variant="gray">Past</Badge> : getStatusBadge(event.status)}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-2">
                            {isDraft ? (
                              <Button
                                variant="primary"
                                size="sm"
                                isLoading={publishingId === event.id}
                                onClick={() =>
                                  statusMutation.mutate({
                                    id: event.id,
                                    status: 'published'
                                  })
                                }
                                className="min-w-[104px] justify-center"
                              >
                                Publish
                              </Button>
                            ) : (
                              <Button
                                variant="primary"
                                size="sm"
                                icon={QrCode}
                                onClick={() =>
                                  navigate(`/staff/events/${event.id}/checkin`)
                                }
                                className="min-w-[104px] justify-center"
                              >
                                Check in
                              </Button>
                            )}

                            <Button
                              variant="secondary"
                              size="sm"
                              icon={Users}
                              onClick={() =>
                                navigate(`/staff/events/${event.id}/attendees`)
                              }
                            >
                              Attendees
                            </Button>

                            <button
                              type="button"
                              onClick={() => openEditModal(event)}
                              title="Edit event"
                              aria-label={`Edit ${event.title}`}
                              className="w-9 h-9 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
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
        <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
          {formErrors.submit && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl text-xs text-red-700 dark:text-red-300 font-medium">
              {formErrors.submit}
            </div>
          )}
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

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Event Cover Image (Optional)
            </label>
            <div className="space-y-2.5">
              {formData.imageUrl ? (
                <div className="relative rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
                  <img
                    src={formData.imageUrl}
                    alt="Event cover preview"
                    className="w-full h-36 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, imageUrl: '' })}
                    className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/90 hover:bg-white text-red-600 text-xs font-semibold shadow-sm cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer bg-gray-50/70 hover:bg-gray-100/70 transition-colors">
                  <ImagePlus className="w-6 h-6 text-gray-400 mb-1" />
                  <span className="text-xs font-semibold text-gray-700">
                    Click to attach an image
                  </span>
                  <span className="text-[11px] text-gray-400 mt-0.5">
                    PNG, JPG, or WebP (auto-optimized)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageAttachment}
                    className="hidden"
                  />
                </label>
              )}
              <input
                type="url"
                placeholder="Or paste an image URL (https://...)"
                value={formData.imageUrl?.startsWith('data:') ? '' : formData.imageUrl}
                onChange={(e) =>
                  setFormData({ ...formData, imageUrl: e.target.value })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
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
                <option value="draft">Draft (Unlisted)</option>
                <option value="published">Published (Open)</option>
                <option value="closed">Closed (Stop registrations)</option>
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
