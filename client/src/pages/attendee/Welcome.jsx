import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Calendar, Search, MapPin, Users, Sparkles, Ticket, QrCode, ArrowRight } from 'lucide-react'

export const Welcome = () => {
  const [searchQuery, setSearchQuery] = useState('')
  const navigate = useNavigate()

  const handleSearch = (e) => {
    e.preventDefault()
    const trimmed = searchQuery.trim()
    navigate(trimmed ? `/events?search=${encodeURIComponent(trimmed)}` : '/events')
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-primary-600 text-white flex items-center justify-center shadow-xs">
            <Calendar className="w-5 h-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-primary-700">
            EMS
          </span>
        </Link>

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
          <div className="flex items-center gap-1.5 px-3 text-sm text-slate-600 shrink-0">
            <MapPin className="w-3.5 h-3.5 text-slate-400" />
            <span>Cebu City, PH</span>
          </div>
          <button
            type="submit"
            className="w-9 h-9 rounded-full bg-primary-600 hover:bg-primary-700 text-white flex items-center justify-center transition-colors shrink-0"
            aria-label="Search events"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>

        {/* Right Actions */}
        <div className="flex items-center gap-3 sm:gap-5 shrink-0">
          <Link
            to="/lookup"
            className="text-sm font-semibold text-slate-600 hover:text-primary-600 transition-colors"
          >
            Find My Ticket
          </Link>
          <Link
            to="/staff/login"
            className="px-4 py-2 rounded-full bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold transition-colors shadow-xs"
          >
            Staff Portal
          </Link>
        </div>
      </header>

      {/* Main Centered Hero Section */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8">
        <div className="w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Visual Collage */}
          <div className="hidden lg:flex lg:col-span-3 flex-col gap-6 items-start">
            <div className="relative bg-primary-50 p-2.5 rounded-2xl border border-primary-100 shadow-xs -rotate-2 hover:rotate-0 transition-transform duration-300">
              <img
                src="/images/cebu-dev-meetup.webp"
                alt="Cebu Dev Meetup"
                className="w-56 h-36 object-cover rounded-xl"
              />
              <span className="absolute -bottom-3 left-4 px-3 py-1 rounded-lg bg-primary-600 text-white text-[11px] font-bold tracking-wide uppercase shadow-sm inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                Near You
              </span>
            </div>

            <div className="ml-8 bg-sky-50 border border-sky-100 rounded-2xl p-4 shadow-xs rotate-2 hover:rotate-0 transition-transform duration-300 w-52">
              <div className="flex items-center gap-2.5 mb-1.5">
                <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center">
                  <QrCode className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-slate-900">Instant QR Pass</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Register in seconds and check in at the door with your digital ticket.
              </p>
            </div>
          </div>

          {/* Center Hero Copy */}
          <div className="lg:col-span-6 text-center max-w-2xl mx-auto">
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance]">
              The{' '}
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-primary-100 text-primary-700 align-middle mx-0.5">
                <Users className="w-5 h-5" />
              </span>{' '}
              events platform. Where{' '}
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-sky-100 text-sky-700 align-middle mx-0.5">
                <Sparkles className="w-5 h-5" />
              </span>{' '}
              interests become{' '}
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-blue-100 text-blue-700 align-middle mx-0.5">
                <Ticket className="w-5 h-5" />
              </span>{' '}
              connections.
            </h1>

            <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl mx-auto">
              Whatever your interest, from developer meetups and hands-on workshops to tech talks in Cebu, there is a seat waiting for you. Browse upcoming events and reserve your pass.
            </p>

            {/* Primary CTA */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/events')}
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
              >
                <span>Explore Events</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/lookup"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors"
              >
                <Ticket className="w-4 h-4 text-primary-600" />
                <span>Find My Ticket</span>
              </Link>
            </div>
          </div>

          {/* Right Visual Collage */}
          <div className="hidden lg:flex lg:col-span-3 flex-col gap-6 items-end">
            <div className="relative bg-sky-50 p-2.5 rounded-2xl border border-sky-100 shadow-xs rotate-2 hover:rotate-0 transition-transform duration-300">
              <img
                src="/images/react-workshop.jpg"
                alt="React Workshop"
                className="w-56 h-36 object-cover rounded-xl"
              />
              <span className="absolute -bottom-3 right-4 px-3 py-1 rounded-lg bg-sky-600 text-white text-[11px] font-bold tracking-wide uppercase shadow-sm">
                Workshops
              </span>
            </div>

            <div className="mr-8 bg-primary-50 border border-primary-100 rounded-2xl p-4 shadow-xs -rotate-2 hover:rotate-0 transition-transform duration-300 w-52">
              <div className="flex items-center gap-2.5 mb-1.5">
                <div className="w-8 h-8 rounded-xl bg-primary-600 text-white flex items-center justify-center">
                  <Calendar className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-slate-900">Cebu Local Events</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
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
