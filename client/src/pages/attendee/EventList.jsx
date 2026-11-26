import React, { useState, useMemo, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Search, Calendar, MapPin, Users, ArrowRight, LayoutGrid, List } from 'lucide-react'
import { getEvents } from '../../lib/api'
import { formatManilaRange, formatManila } from '../../lib/date'
import { matchesLocation } from '../../lib/location'
import AttendeeLayout from '../../components/layout/AttendeeLayout'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import LocationPicker from '../../components/ui/LocationPicker'
import clsx from 'clsx'

export const EventList = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('search') || '')
  const [selectedLocation, setSelectedLocation] = useState(() => searchParams.get('location') || '')
  const [debouncedSearch, setDebouncedSearch] = useState(searchTerm)
  const [selectedFilter, setSelectedFilter] = useState('all') // 'all' | 'ongoing' | 'upcoming' | 'past'
  const [viewMode, setViewMode] = useState('grid') // 'grid' | 'list'

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 200)
    return () => clearTimeout(timer)
  }, [searchTerm])

  // Sync URL query params when search or location changes
  useEffect(() => {
    const params = new URLSearchParams()
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim())
    if (selectedLocation.trim()) params.set('location', selectedLocation.trim())
    setSearchParams(params, { replace: true })
  }, [debouncedSearch, selectedLocation, setSearchParams])

  // Fetch published events using TanStack Query
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['events', 'public'],
    queryFn: () => getEvents(),
    refetchInterval: 30000 // auto-refetch every 30 seconds
  })

  // Normalize list of events from response
  const events = useMemo(() => {
    if (!data) return []
    if (Array.isArray(data)) return data
    if (Array.isArray(data.events)) return data.events
    if (Array.isArray(data.data)) return data.data
    return []
  }, [data])

  // Filter events based on tab and search
  const filteredEvents = useMemo(() => {
    const now = new Date()

    return events.filter((event) => {
      // Search matching
      const matchesSearch =
        debouncedSearch.trim() === '' ||
        event.title?.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        event.description?.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        event.venue?.toLowerCase().includes(debouncedSearch.toLowerCase())

      if (!matchesSearch) return false
      if (!matchesLocation(event.venue, selectedLocation)) return false

      // Date filtering
      const start = (event.startsAt || event.startDate) ? new Date(event.startsAt || event.startDate) : null
      const end = (event.endsAt || event.endDate) ? new Date(event.endsAt || event.endDate) : null

      if (selectedFilter === 'upcoming') {
        if (!end && !start) return false
        return (end || start) >= now
      }
      if (selectedFilter === 'past') {
        if (!end && !start) return false
        const eventEnd = end || start
        return eventEnd < now
      }

      return true
    }).sort(
      (a, b) =>
        new Date(b.startsAt || b.startDate || 0) -
        new Date(a.startsAt || a.startDate || 0)
    )
  }, [events, debouncedSearch, selectedLocation, selectedFilter])

  // Helper to compute event capacity & spots left
  const getCapacityInfo = (event) => {
    const capacity = Number(event.capacity) || 0
    const count =
      event.confirmedCount ??
      event._count?.registrations ??
      event.registeredCount ??
      event.attendeesCount ??
      (Array.isArray(event.registrations) ? event.registrations.length : 0)
    const spotsLeft = Math.max(0, capacity - count)
    const isFull = capacity > 0 && spotsLeft === 0
    return { capacity, count, spotsLeft, isFull }
  }

  // Generate solid blue-toned palette based on string hash for placeholder banner
  const getGradientForTitle = (title = '') => {
    const colors = [
      'bg-primary-600',
      'bg-primary-700',
      'bg-sky-600',
      'bg-blue-700',
      'bg-primary-800'
    ]
    let hash = 0
    for (let i = 0; i < title.length; i++) {
      hash = title.charCodeAt(i) + ((hash << 5) - hash)
    }
    const index = Math.abs(hash) % colors.length
    return colors[index]
  }

  // Compute counts per filter tab
  const counts = useMemo(() => {
    const now = new Date()
    let upcoming = 0
    let past = 0
    for (const ev of events) {
      const start = (ev.startsAt || ev.startDate) ? new Date(ev.startsAt || ev.startDate) : null
      const end = (ev.endsAt || ev.endDate) ? new Date(ev.endsAt || ev.endDate) : null
      const eventEnd = end || start
      if (eventEnd && eventEnd < now) past++
      else if (eventEnd) upcoming++
    }
    return { all: events.length, upcoming, past }
  }, [events])

  return (
    <AttendeeLayout title="Events">
      {/* Toolbar matching reference dashboard */}
      <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Filter Pill Tabs with counts */}
        <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-blue-100 shadow-xs overflow-x-auto self-start max-w-full">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'upcoming', label: `Upcoming (${counts.upcoming})` },
            { id: 'past', label: `Past (${counts.past})` }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedFilter(tab.id)}
              className={clsx(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap',
                selectedFilter === tab.id
                  ? 'bg-primary-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-primary-700 hover:bg-primary-50'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Right Controls: Search, Location Filter, View Toggle */}
        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search events..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-full text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 shadow-xs"
            />
          </div>

          <LocationPicker
            value={selectedLocation}
            onChange={setSelectedLocation}
            events={events}
            placeholder="All Locations"
            variant="toolbar"
            align="right"
          />

          <div className="inline-flex items-center bg-white border border-gray-200 rounded-full p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={clsx(
                'p-1.5 rounded-full transition-colors',
                viewMode === 'grid' ? 'bg-primary-50 text-primary-600' : 'text-gray-400 hover:text-gray-700'
              )}
              title="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={clsx(
                'p-1.5 rounded-full transition-colors',
                viewMode === 'list' ? 'bg-primary-50 text-primary-600' : 'text-gray-400 hover:text-gray-700'
              )}
              title="List view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Loading Skeletons */}
      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm animate-pulse"
            >
              <div className="h-44 bg-gray-200" />
              <div className="p-5 space-y-3">
                <div className="h-4 bg-gray-200 rounded w-3/4" />
                <div className="h-3 bg-gray-200 rounded w-1/2" />
                <div className="h-3 bg-gray-200 rounded w-2/3" />
                <div className="pt-2 flex justify-between">
                  <div className="h-5 bg-gray-200 rounded-full w-20" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error state */}
      {!isLoading && isError && (
        <div className="text-center py-16 bg-white rounded-2xl border border-red-100 p-8">
          <p className="text-red-600 font-semibold mb-2">Unable to load events</p>
          <p className="text-sm text-gray-500 mb-4">Please check your connection or try again.</p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !isError && filteredEvents.length === 0 && (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-200 p-8 shadow-xs">
          <div className="w-16 h-16 mx-auto rounded-full bg-primary-50 text-primary-600 flex items-center justify-center mb-4">
            <Calendar className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-gray-900">No events found</h3>
          <p className="text-sm text-gray-500 max-w-sm mx-auto mt-1 mb-6">
            {searchTerm || selectedLocation
              ? `No events match ${[
                  searchTerm ? `"${searchTerm}"` : '',
                  selectedLocation ? `in "${selectedLocation}"` : ''
                ]
                  .filter(Boolean)
                  .join(' ')}. Try adjusting your search or location.`
              : 'There are currently no events listed in this category.'}
          </p>
          {(searchTerm || selectedLocation) && (
            <button
              onClick={() => {
                setSearchTerm('')
                setSelectedLocation('')
              }}
              className="text-sm font-medium text-primary-600 hover:text-primary-700 underline cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Events Grid / List */}
      {!isLoading && !isError && filteredEvents.length > 0 && viewMode === 'list' && (
        <div className="space-y-3">
          {filteredEvents.map((event) => {
            const { capacity, spotsLeft, isFull } = getCapacityInfo(event)
            const end = (event.endsAt || event.endDate) ? new Date(event.endsAt || event.endDate) : null
            const start = (event.startsAt || event.startDate) ? new Date(event.startsAt || event.startDate) : null
            const isPast = Boolean((end || start) && (end || start) < new Date())
            return (
              <div
                key={event.id}
                onClick={() => navigate(`/events/${event.id}`)}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-primary-300 hover:shadow-sm transition-all cursor-pointer"
              >
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-base truncate">
                    {event.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-slate-600 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy · h:mm a')}
                      {(event.endsAt || event.endDate) && ` – ${formatManila(event.endsAt || event.endDate, 'h:mm a')}`}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {event.venue || 'TBA'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={clsx(
                      'px-3 py-1 rounded-full text-xs font-semibold tabular-nums',
                      isPast
                        ? 'bg-slate-100 text-slate-600 border border-slate-200'
                        : isFull
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-primary-50 text-primary-700 border border-primary-100'
                    )}
                  >
                    {isPast ? 'Ended' : isFull ? 'Full' : `${spotsLeft} / ${capacity} spots`}
                  </span>
                  <span
                    className={clsx(
                      'inline-flex items-center gap-1 text-xs font-semibold',
                      isPast ? 'text-slate-400' : 'text-primary-600 dark:text-white'
                    )}
                  >
                    {isPast ? 'Registration Closed' : isFull ? 'Details' : 'Register'}
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!isLoading && !isError && filteredEvents.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEvents.map((event) => {
            const { capacity, spotsLeft, isFull } = getCapacityInfo(event)
            const end = (event.endsAt || event.endDate) ? new Date(event.endsAt || event.endDate) : null
            const start = (event.startsAt || event.startDate) ? new Date(event.startsAt || event.startDate) : null
            const isPast = Boolean((end || start) && (end || start) < new Date())
            const initials = (event.title || 'Event')
              .split(' ')
              .map((n) => n[0])
              .join('')
              .toUpperCase()
              .slice(0, 2)

            return (
              <div
                key={event.id}
                onClick={() => navigate(`/events/${event.id}`)}
                className="group rounded-2xl p-1.5 flex flex-col hover:bg-white/70 transition-all duration-150 cursor-pointer"
              >
                {/* Concentric inner banner (outer rounded-2xl - padding = rounded-xl) */}
                <div
                  className={clsx(
                    'h-32 w-full rounded-xl flex items-center justify-center relative overflow-hidden select-none',
                    event.imageUrl ? 'bg-slate-100' : getGradientForTitle(event.title)
                  )}
                >
                  {event.imageUrl ? (
                    <img
                      src={event.imageUrl}
                      alt={event.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <span className="text-3xl font-extrabold text-white/95 tracking-wider">
                      {initials}
                    </span>
                  )}

                  {/* Single semantic status pill on bottom-right */}
                  <div className="absolute bottom-2 right-2">
                    {isPast ? (
                      <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800/90 text-white shadow-sm uppercase tracking-wide">
                        Ended
                      </span>
                    ) : isFull ? (
                      <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-600 text-white shadow-sm uppercase tracking-wide">
                        Full
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/95 text-slate-800 shadow-sm tabular-nums">
                        {spotsLeft} of {capacity} left
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Content */}
                <div className="px-2 pt-2.5 pb-1 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base group-hover:text-primary-600 transition-colors line-clamp-1 leading-snug mb-1.5">
                      {event.title}
                    </h3>

                    <div className="space-y-1 text-xs text-slate-600">
                      <div className="flex items-center gap-2 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy · h:mm a')}
                          {(event.endsAt || event.endDate) && ` – ${formatManila(event.endsAt || event.endDate, 'h:mm a')}`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{event.venue || 'TBA'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Bottom CTA */}
                  <div
                    className={clsx(
                      'mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-semibold',
                      isPast
                        ? 'text-slate-400'
                        : 'text-primary-600 group-hover:text-primary-700 dark:text-white dark:group-hover:text-white'
                    )}
                  >
                    <span>{isPast ? 'Registration Closed' : isFull ? 'View Details' : 'Register Now'}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </AttendeeLayout>
  )
}

export default EventList
