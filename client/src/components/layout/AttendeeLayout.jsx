import React, { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Calendar, Ticket, LogIn, Menu, X, Bell } from 'lucide-react'
import clsx from 'clsx'

export const AttendeeLayout = ({ children, title }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()

  const navLinks = [
    { name: 'Events', to: '/', icon: Calendar, end: true },
    { name: 'Find My Ticket', to: '/lookup', icon: Ticket, end: false }
  ]

  const derivedTitle =
    title ||
    (location.pathname.startsWith('/lookup')
      ? 'Find My Ticket'
      : location.pathname.startsWith('/ticket')
      ? 'My Event Ticket'
      : location.pathname.includes('/register')
      ? 'Event Registration'
      : location.pathname.startsWith('/events/')
      ? 'Event Details'
      : 'Events')

  return (
    <div className="h-screen overflow-hidden bg-[#f4f7fe] flex text-gray-900">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-gray-900/50 backdrop-blur-xs md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Floating Blue Sidebar (matching reference dashboard layout) */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 w-64 bg-primary-700 text-white flex flex-col transition-transform duration-200 ease-in-out md:translate-x-0 md:static md:inset-auto md:m-3 md:rounded-2xl md:shadow-lg md:shadow-primary-900/15 overflow-hidden shrink-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand / Logo */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-white/15">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-white text-primary-700 flex items-center justify-center shadow-sm">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-white block leading-none">
                EMS
              </span>
              <span className="text-[10px] tracking-wider text-primary-100 uppercase font-semibold block mt-0.5">
                Cebu Events
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-primary-100 hover:text-white hover:bg-white/10 focus:outline-none"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          {navLinks.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                    isActive
                      ? 'bg-white text-primary-700 shadow-sm font-semibold'
                      : 'text-primary-100 hover:bg-white/10 hover:text-white'
                  )
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            )
          })}
        </nav>

        {/* Bottom Staff Portal Link */}
        <div className="p-4 border-t border-white/15 bg-primary-900/25">
          <Link
            to="/staff/login"
            onClick={() => setSidebarOpen(false)}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-primary-100 hover:bg-white/15 hover:text-white transition-all"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Staff Portal</span>
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto">
        {/* Top Header Bar */}
        <header className="h-16 bg-[#f4f7fe]/90 backdrop-blur-sm border-b border-blue-100/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 rounded-xl bg-white text-gray-600 hover:text-primary-600 border border-gray-200 shadow-xs focus:outline-none"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-xl font-bold text-gray-900 tracking-tight">
              {derivedTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/lookup"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-xs font-semibold text-gray-700 hover:text-primary-700 border border-gray-200 shadow-xs transition-colors"
            >
              <Ticket className="w-3.5 h-3.5 text-primary-600" />
              <span>Find My Ticket</span>
            </Link>
            <Link
              to="/staff/login"
              className="w-9 h-9 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:text-primary-600 shadow-xs transition-colors"
              title="Staff Portal"
            >
              <Bell className="w-4 h-4" />
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Minimal Footer */}
        <footer className="px-4 sm:px-6 lg:px-8 py-4 text-xs text-gray-400 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-blue-100/60">
          <span>© {new Date().getFullYear()} EMS · Cebu Local Time (UTC+8)</span>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-primary-600 transition-colors">
              Events
            </Link>
            <Link to="/lookup" className="hover:text-primary-600 transition-colors">
              Find My Ticket
            </Link>
            <Link to="/staff/login" className="hover:text-primary-600 transition-colors">
              Staff Login
            </Link>
          </div>
        </footer>
      </div>
    </div>
  )
}

export default AttendeeLayout
