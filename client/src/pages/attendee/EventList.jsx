import React, { useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Search, Calendar, MapPin, Users, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react'
import { getEvents } from '../../lib/api'
import { formatManilaRange, formatManila } from '../../lib/date'
import { getSavedTicket } from '../../lib/myTickets'
import AttendeeLayout from '../../components/layout/AttendeeLayout'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import clsx from 'clsx'

export const EventList = () => {
  const navigate = useNavigate()
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedFilter, setSelectedFilter] = useState('all') // 'all' | 'ongoing' | 'upcoming' | 'past'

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
        searchTerm.trim() === '' ||
        event.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        event.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        event.venue?.toLowerCase().includes(searchTerm.toLowerCase())

      if (!matchesSearch) return false

      // Date filtering
      const start = (event.startsAt || event.startDate) ? new Date(event.startsAt || event.startDate) : null
      const end = (event.endsAt || event.endDate) ? new Date(event.endsAt || event.endDate) : null

      if (selectedFilter === 'ongoing') {
        if (!start) return false
        return start <= now && (!end || end >= now)
      }
      if (selectedFilter === 'upcoming') {
        if (!start) return false
        return start > now
      }
      if (selectedFilter === 'past') {
        if (!end && !start) return false
        const eventEnd = end || start
        return eventEnd < now
      }

      return true
    })
  }, [events, searchTerm, selectedFilter])

  // Helper to compute event capacity & spots left
  const getCapacityInfo = (event) => {
    const capacity = Number(event.capacity) || 0
    const count =
      event._count?.registrations ??
      event.registeredCount ??
      event.attendeesCount ??
      event.confirmedCount ??
      (Array.isArray(event.registrations) ? event.registrations.length : 0)
    const spotsLeft = Math.max(0, capacity - count)
    const isFull = capacity > 0 && spotsLeft === 0
    return { capacity, count, spotsLeft, isFull }
  }

  // Generate color palette based on string hash for placeholder gradient
  const getGradientForTitle = (title = '') => {
    const gradients = [
      'from-primary-600 to-indigo-800',
      'from-purple-600 to-pink-600',
      'from-indigo-600 to-blue-700',
      'from-violet-700 to-purple-900',
      'from-purple-800 to-primary-700'
    ]
    let hash = 0
    for (let i = 0; i < title.length; i++) {
      hash = title.charCodeAt(i) + ((hash << 5) - hash)
    }
    const index = Math.abs(hash) % gradients.length
    return gradients[index]
  }

  return (
    <AttendeeLayout>
      {/* Hero Header */}
      <div className="mb-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-100 text-primary-700 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Explore & Register</span>
            </div>
            <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight sm:text-4xl">
              Upcoming Events
            </h1>
            <p className="mt-2 text-base text-gray-600 max-w-2xl">
              Discover workshops, meetups, and conferences. Reserve your ticket in seconds.
            </p>
          </div>

          {/* Search bar */}
          <div className="w-full md:w-80">
            <Input
              type="text"
              placeholder="Search by title, venue..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              icon={Search}
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 border-b border-gray-200 pb-3 overflow-x-auto">
          {[
            { id: 'all', label: 'All Events' },
            { id: 'ongoing', label: 'Ongoing' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'past', label: 'Past' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedFilter(tab.id)}
              className={clsx(
                'px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap',
                selectedFilter === tab.id
                  ? 'bg-primary-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              )}
            >
              {tab.label}
            </button>
          ))}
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
            {searchTerm
              ? `No events match "${searchTerm}". Try adjusting your search or filter.`
              : 'There are currently no events listed in this category.'}
          </p>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="text-sm font-medium text-primary-600 hover:text-primary-700 underline"
            >
              Clear search filter
            </button>
          )}
        </div>
      )}

      {/* Events Grid (1 col mobile, 2 tablet, 4 desktop) */}
      {!isLoading && !isError && filteredEvents.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredEvents.map((event) => {
            const { spotsLeft, isFull } = getCapacityInfo(event)
            const savedTicket = getSavedTicket(event.id)
            const isJoined = Boolean(savedTicket)
            const isWaitlisted = savedTicket?.status?.toLowerCase() === 'waitlisted'
            const initials = (event.title || 'Event')
              .split(' ')
              .map((n) => n[0])
              .join('')
              .toUpperCase()
              .slice(0, 2)

            return (
              <Card
                key={event.id}
                hoverable
                padding="none"
                onClick={() => navigate(`/events/${event.id}`)}
                className="group flex flex-col h-full hover:-translate-y-1"
              >
                {/* Image Placeholder with Gradient & Initials */}
                <div
                  className={clsx(
                    'h-44 w-full bg-gradient-to-br flex items-center justify-center relative p-4 overflow-hidden select-none',
                    event.imageUrl ? 'bg-gray-100' : getGradientForTitle(event.title)
                  )}
                >
                  {event.imageUrl ? (
                    <img
                      src={event.imageUrl}
                      alt={event.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <>
                      <div className="absolute inset-0 bg-black/10" />
                      <span className="text-4xl font-extrabold text-white/90 tracking-wider">
                        {initials}
                      </span>
                    </>
                  )}

                  {/* Badges on image */}
                  <div className="absolute top-3 right-3 flex flex-col gap-1 items-end">
                    {isJoined && (
                      <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-green-600 text-white shadow-md flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isWaitlisted ? 'Waitlisted' : 'Joined'}
                      </span>
                    )}
                    {isFull ? (
                      <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-red-600 text-white shadow-md uppercase tracking-wider">
                        Full
                      </span>
                    ) : spotsLeft > 0 ? (
                      <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white/90 backdrop-blur-xs text-gray-800 shadow-sm">
                        {spotsLeft} spots left
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Card Content */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-bold text-gray-900 text-lg group-hover:text-primary-600 transition-colors line-clamp-1 mb-2">
                      {event.title}
                    </h3>

                    {/* Date/Time */}
                    <div className="flex items-center gap-2 text-xs text-gray-600 mb-2">
                      <Calendar className="w-4 h-4 text-primary-600 shrink-0" />
                      <span className="truncate">
                        {formatManila(event.startsAt || event.startDate, 'MMM d, yyyy · h:mm a')}
                      </span>
                    </div>

                    {/* Venue */}
                    <div className="flex items-center gap-2 text-xs text-gray-600 mb-3">
                      <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                      <span className="truncate">{event.venue || 'Online / TBA'}</span>
                    </div>

                    {event.description && (
                      <p className="text-xs text-gray-500 line-clamp-2 mb-4">
                        {event.description}
                      </p>
                    )}
                  </div>

                  {/* Card Bottom CTA */}
                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs font-semibold text-primary-600 group-hover:text-primary-700">
                    <span className={isJoined ? 'text-green-700' : ''}>
                      {isJoined ? (isWaitlisted ? 'Waitlisted · View Ticket' : 'Joined · View Ticket') : isFull ? 'View Details' : 'Register Now'}
                    </span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </AttendeeLayout>
  )
}

export default EventList
