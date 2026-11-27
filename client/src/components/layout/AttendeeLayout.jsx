import React, { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Calendar, Ticket, LogIn, Menu, X, Sun, Moon, HelpCircle } from 'lucide-react'
import clsx from 'clsx'
import { useTheme } from '../../hooks/useTheme'

export const AttendeeLayout = ({ children, title }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const { isDark, toggleTheme } = useTheme()

  const navLinks = [
    { name: 'Events', to: '/events', icon: Calendar, end: true },
    { name: 'Find My Ticket', to: '/lookup', icon: Ticket, end: false },
    { name: 'Help', to: '/help', icon: HelpCircle, end: true }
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
    <div className="h-dvh overflow-hidden bg-[#f4f7fe] flex text-gray-900">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-gray-900/50 backdrop-blur-xs md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Floating Sidebar */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 w-52 bg-white text-slate-900 border-r md:border border-slate-200/80 flex flex-col transition-transform duration-200 ease-in-out md:translate-x-0 md:static md:inset-auto md:m-3 md:rounded-2xl md:shadow-sm overflow-hidden shrink-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand / Logo */}
        <div className="h-16 flex items-center justify-between px-3 border-b border-slate-100">
          <Link to="/" className="flex items-center group pl-4">
            <span className="text-xl font-extrabold tracking-tight text-primary-700 dark:text-white block leading-none">
              convene
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-white/10 dark:hover:text-white focus:outline-none"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto">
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
                      ? 'bg-primary-50 text-primary-700 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/5 dark:hover:text-white'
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
        <div className="p-4 border-t border-slate-100">
          <Link
            to="/staff/login"
            onClick={() => setSidebarOpen(false)}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/5 dark:hover:text-white transition-all"
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>Staff Portal</span>
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto overscroll-y-contain">
        {/* Top Header Bar */}
        <header className="min-h-[68px] md:h-[76px] md:pt-3 shrink-0 bg-[#f4f7fe]/90 backdrop-blur-sm border-b border-blue-100/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-white text-gray-600 hover:text-primary-600 border border-gray-200 shadow-xs focus:outline-none shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-2xl md:text-xl font-bold text-gray-900 tracking-tight truncate">
              {derivedTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-11 h-11 md:w-9 md:h-9 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-600 hover:text-primary-600 shadow-xs transition-colors cursor-pointer"
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {isDark ? <Sun className="w-4 h-4 text-white" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Minimal Footer */}
        <footer className="px-4 sm:px-6 lg:px-8 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-xs text-gray-400 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-blue-100/60">
          <span>© {new Date().getFullYear()} convene · Cebu Local Time (UTC+8)</span>
          <div className="flex items-center gap-4">
            <Link to="/events" className="hover:text-primary-600 transition-colors">
              Events
            </Link>
            <Link to="/lookup" className="hover:text-primary-600 transition-colors">
              Find My Ticket
            </Link>
            <Link to="/privacy" className="hover:text-primary-600 transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-primary-600 transition-colors">
              Terms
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
