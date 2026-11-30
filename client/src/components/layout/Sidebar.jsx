import React from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Calendar,
  LayoutDashboard,
  QrCode,
  ClipboardList,
  LogOut,
  X,
  UserCheck,
  Users,
  HelpCircle
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import clsx from 'clsx'

export const Sidebar = ({ isOpen = false, onClose }) => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/staff/login')
  }

  const isOrganizer = user?.role === 'organizer'

  const navItems = [
    ...(isOrganizer
      ? [
          {
            name: 'Dashboard',
            to: '/staff/dashboard',
            icon: LayoutDashboard
          },
          {
            name: 'Events',
            to: '/staff/events',
            icon: Calendar
          }
        ]
      : []),
    {
      name: 'Check-in',
      to: '/staff/checkin',
      icon: QrCode
    },
    ...(isOrganizer
      ? [
          {
            name: 'Audit Logs',
            to: '/staff/audit-logs',
            icon: ClipboardList
          },
          {
            name: 'Staff Team',
            to: '/staff/team',
            icon: Users
          }
        ]
      : []),
    {
      name: 'Help',
      to: '/staff/help',
      icon: HelpCircle
    }
  ]

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-gray-900/50 backdrop-blur-xs md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Floating Sidebar (matching AttendeeLayout) */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 w-52 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-r md:border border-slate-200/80 dark:border-slate-800 flex flex-col transition-transform duration-200 ease-in-out md:translate-x-0 md:sticky md:top-3 md:h-[calc(100dvh-1.5rem)] md:inset-auto md:m-3 md:rounded-2xl md:shadow-sm overflow-hidden shrink-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand / Logo */}
        <div className="h-16 flex items-center justify-between px-3 border-b border-slate-100 dark:border-slate-800">
          <div className="pl-4">
            <span className="text-xl font-extrabold tracking-tight text-primary-700 dark:text-white block leading-none">
              convene
            </span>
          </div>

          {/* Close button for mobile */}
          <button
            type="button"
            onClick={onClose}
            className="md:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-white/10 dark:hover:text-white focus:outline-none"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => onClose?.()}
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

        {/* Bottom Links: Public Site & Logout */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-1">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/5 dark:hover:text-white transition-all"
          >
            <UserCheck className="w-4 h-4 shrink-0" />
            <span>Public Site</span>
          </a>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/5 dark:hover:text-white transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
