import React, { useState, useMemo, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Calendar, Search, MapPin, Ticket, QrCode, ArrowRight } from 'lucide-react'
import { getEvents } from '../../lib/api'
import LocationPicker from '../../components/ui/LocationPicker'

export const Welcome = ({ isOpen = true }) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedLocation, setSelectedLocation] = useState('Cebu City, PH')
  const [shouldRender, setShouldRender] = useState(isOpen)
  const [isSlidingUp, setIsSlidingUp] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true)
      setIsSlidingUp(false)
    } else if (shouldRender) {
      setIsSlidingUp(true)
    }
  }, [isOpen, shouldRender])

  const { data } = useQuery({
    queryKey: ['events', 'public'],
    queryFn: () => getEvents(),
    staleTime: 30000
  })

  const events = useMemo(() => {
    if (!data) return []
    if (Array.isArray(data)) return data
    if (Array.isArray(data.events)) return data.events
    if (Array.isArray(data.data)) return data.data
    return []
  }, [data])

  const navigateWithSlide = useCallback((path) => {
    if (isSlidingUp) return
    setIsSlidingUp(true)
    navigate(path)
  }, [isSlidingUp, navigate])

  const handleTransitionEnd = useCallback((e) => {
    if (e.target === e.currentTarget && e.propertyName === 'transform' && isSlidingUp) {
      setShouldRender(false)
      setIsSlidingUp(false)
    }
  }, [isSlidingUp])

  const handleSearch = (e) => {
    e.preventDefault()
    const params = new URLSearchParams()
    const trimmedSearch = searchQuery.trim()
    const trimmedLocation = selectedLocation.trim()
    if (trimmedSearch) params.set('search', trimmedSearch)
    if (trimmedLocation) params.set('location', trimmedLocation)
    const qs = params.toString()
    navigateWithSlide(qs ? `/events?${qs}` : '/events')
  }

  if (!shouldRender) return null

  return (
    <div
      className={`fixed inset-0 z-50 overflow-y-auto bg-white dark:bg-[#181818] text-slate-900 flex flex-col welcome-modal${isSlidingUp ? ' welcome-modal-exit' : ''}`}
      onTransitionEnd={handleTransitionEnd}
    >
      {/* Top Navigation Bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center shrink-0 cursor-pointer"
        >
          <span className="text-2xl font-extrabold tracking-tight text-primary-700 dark:text-white">
            convene
          </span>
        </button>

        {/* Center Search Pill (matching Meetup layout) */}
        <form
          onSubmit={handleSearch}
          className="hidden md:flex items-center bg-white border border-slate-200 rounded-full p-1 pl-4 shadow-xs hover:border-slate-300 focus-within:border-primary-400 focus-within:ring-2 focus-within:ring-primary-500/20 transition-all max-w-lg w-full"
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events..."
            className="flex-1 text-sm text-slate-800 placeholder-slate-400 bg-transparent focus:outline-none min-w-0 pr-3"
          />
          <div className="h-5 w-px bg-slate-200 shrink-0" />
          <LocationPicker
            value={selectedLocation}
            onChange={setSelectedLocation}
            events={events}
            placeholder="All Locations"
            variant="pill"
            align="right"
          />
          <button
            type="submit"
            className="w-9 h-9 rounded-full bg-primary-600 hover:bg-primary-700 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            aria-label="Search events"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>

        {/* Right Actions */}
        <div className="flex items-center gap-3 sm:gap-5 shrink-0">
          <button
            type="button"
            onClick={() => navigateWithSlide('/lookup')}
            className="text-sm font-semibold text-slate-600 hover:text-primary-600 transition-colors cursor-pointer"
          >
            Find My Ticket
          </button>
          <button
            type="button"
            onClick={() => navigateWithSlide('/staff/login')}
            className="px-4 py-2 rounded-full bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors shadow-xs cursor-pointer"
          >
            Staff Portal
          </button>
        </div>
      </header>

      {/* Main Centered Hero Section */}
      {/* Main Hero Section (scaled to fit 100% zoom cleanly) */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-4">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Visual Collage */}
          <div className="hidden lg:flex lg:col-span-3 flex-col gap-5 items-start">
            <div className="relative bg-primary-50 p-2 rounded-2xl border border-primary-100 shadow-xs -rotate-2 hover:rotate-0 transition-transform duration-300">
              <img
                src="/images/cebu-dev-meetup.webp"
                alt="Cebu Dev Meetup"
                className="w-48 h-32 object-cover rounded-xl"
              />
              <span className="absolute -bottom-2.5 left-4 px-2.5 py-0.5 rounded-lg bg-primary-600 text-white text-[10px] font-bold tracking-wide uppercase shadow-sm inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                Near You
              </span>
            </div>

            <div className="ml-6 bg-sky-50 border border-sky-100 rounded-2xl p-3.5 shadow-xs rotate-2 hover:rotate-0 transition-transform duration-300 w-44">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center">
                  <QrCode className="w-3.5 h-3.5" />
                </div>
                <span className="text-[11px] font-bold text-slate-900">Instant QR Pass</span>
              </div>
              <p className="text-[10px] text-slate-600 leading-relaxed">
                Register in seconds and check in at the door with your digital ticket.
              </p>
            </div>
          </div>

          {/* Center Hero Copy */}
          <div className="lg:col-span-6 text-center max-w-[640px] mx-auto">
            <h1
              style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
              className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] text-[#232326] dark:text-white leading-[1.28]"
            >
              The{' '}
              <span className="inline-flex items-center justify-center align-middle mx-1" aria-hidden="true">
                <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none">
                  <circle cx="13" cy="12" r="4.5" fill="#2563EB" />
                  <path d="M5.5 27c0-4.1 3.4-7.5 7.5-7.5s7.5 3.4 7.5 7.5" fill="#3B82F6" />
                  <circle cx="24" cy="13.5" r="3.5" fill="#F59E0B" />
                  <path d="M19.5 27c0-3.3 2.5-6 5.5-6s5.5 2.7 5.5 6" fill="#FBBF24" />
                </svg>
              </span>{' '}
              events platform. Where{' '}
              <span className="inline-flex items-center justify-center align-middle mx-1" aria-hidden="true">
                <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none">
                  <path d="M18 4l3.2 9.8L31 17l-9.8 3.2L18 30l-3.2-9.8L5 17l9.8-3.2L18 4z" fill="#F59E0B" />
                  <path d="M28.5 5l1.2 3.5L33 9.7l-3.3 1.2-1.2 3.5-1.2-3.5L24 9.7l3.3-1.2L28.5 5z" fill="#EC4899" />
                  <circle cx="8" cy="27" r="2.2" fill="#38BDF8" />
                </svg>
              </span>{' '}
              interests become{' '}
              <span className="inline-flex items-center justify-center align-middle mx-1" aria-hidden="true">
                <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none">
                  <path d="M5 12a2 2 0 012-2h22a2 2 0 012 2v3.2a2.8 2.8 0 000 5.6V24a2 2 0 01-2 2H7a2 2 0 01-2-2v-3.2a2.8 2.8 0 000-5.6V12z" fill="#10B981" />
                  <line x1="14" y1="11.5" x2="14" y2="24.5" stroke="#ffffff" strokeWidth="2" strokeDasharray="2.5 2.5" strokeLinecap="round" />
                  <circle cx="22.5" cy="18" r="3" fill="#FDE047" />
                </svg>
              </span>{' '}
              connections.
            </h1>

            <p className="mt-4 text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-lg mx-auto">
              Whatever your interest, from developer meetups and hands-on workshops to tech talks in Cebu, there is a seat waiting for you. Browse upcoming events and reserve your pass.
            </p>

            {/* Primary CTA */}
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigateWithSlide('/events')}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
              >
                <span>Explore Events</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateWithSlide('/lookup')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
              >
                <Ticket className="w-4 h-4 text-primary-600" />
                <span>Find My Ticket</span>
              </button>
            </div>
          </div>

          {/* Right Visual Collage */}
          <div className="hidden lg:flex lg:col-span-3 flex-col gap-5 items-end">
            <div className="relative bg-sky-50 p-2 rounded-2xl border border-sky-100 shadow-xs rotate-2 hover:rotate-0 transition-transform duration-300">
              <img
                src="/images/react-workshop.jpg"
                alt="React Workshop"
                className="w-48 h-32 object-cover rounded-xl"
              />
              <span className="absolute -bottom-2.5 right-4 px-2.5 py-0.5 rounded-lg bg-sky-600 text-white text-[10px] font-bold tracking-wide uppercase shadow-sm">
                Workshops
              </span>
            </div>

            <div className="mr-6 bg-primary-50 border border-primary-100 rounded-2xl p-3.5 shadow-xs -rotate-2 hover:rotate-0 transition-transform duration-300 w-44">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-7 h-7 rounded-lg bg-primary-600 text-white flex items-center justify-center">
                  <Calendar className="w-3.5 h-3.5" />
                </div>
                <span className="text-[11px] font-bold text-slate-900">Cebu Local Events</span>
              </div>
              <p className="text-[10px] text-slate-600 leading-relaxed">
                Free community sessions with live capacity tracking and automatic waitlists.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default Welcome
