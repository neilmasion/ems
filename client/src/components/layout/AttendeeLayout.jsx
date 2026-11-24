import React, { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Calendar, Search, LogIn, Menu, X, ShieldCheck } from 'lucide-react'
import clsx from 'clsx'

export const AttendeeLayout = ({ children }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navLinks = [
    { name: 'Events', to: '/' },
    { name: 'Find My Ticket', to: '/lookup' }
  ]

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col text-gray-900">
      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-primary-600 text-white flex items-center justify-center shadow-sm group-hover:bg-primary-700 transition-colors">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xl font-extrabold tracking-tight text-gray-900">
                  EMS
                </span>
                <span className="text-[10px] uppercase font-bold text-primary-600 block tracking-wider">
                  Events
                </span>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    clsx(
                      'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                      isActive
                        ? 'text-primary-700 bg-primary-50 font-semibold'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                    )
                  }
                >
                  {link.name}
                </NavLink>
              ))}
            </nav>

            {/* Right side: Staff Portal link */}
            <div className="hidden md:flex items-center gap-3">
              <Link
                to="/staff/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-primary-600 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Staff Portal</span>
              </Link>
            </div>

            {/* Mobile menu button */}
            <div className="flex md:hidden items-center">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none"
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-100 bg-white px-4 pt-3 pb-4 space-y-1">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  clsx(
                    'block px-3 py-2 rounded-lg text-base font-medium',
                    isActive
                      ? 'text-primary-700 bg-primary-50 font-semibold'
                      : 'text-gray-700 hover:bg-gray-100'
                  )
                }
              >
                {link.name}
              </NavLink>
            ))}
            <div className="pt-2 border-t border-gray-100">
              <Link
                to="/staff/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:text-primary-600"
              >
                <LogIn className="w-4 h-4" />
                <span>Staff Portal</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-primary-600 text-white flex items-center justify-center">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <p className="text-sm font-semibold text-gray-700">
                Event Management System
              </p>
            </div>

            <div className="flex items-center gap-6 text-xs text-gray-500">
              <Link to="/" className="hover:text-primary-600 transition-colors">
                Browse Events
              </Link>
              <Link to="/lookup" className="hover:text-primary-600 transition-colors">
                Find My Ticket
              </Link>
              <Link to="/staff/login" className="hover:text-primary-600 transition-colors">
                Staff Login
              </Link>
            </div>

            <p className="text-xs text-gray-400">
              © {new Date().getFullYear()} EMS. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default AttendeeLayout
