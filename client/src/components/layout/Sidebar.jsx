import React from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  Calendar,
  LayoutDashboard,
  QrCode,
  ClipboardList,
  Settings,
  LogOut,
  X,
  UserCheck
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

  const navItems = [
    {
      name: 'Dashboard',
      to: '/staff/dashboard',
      icon: LayoutDashboard
    },
    {
      name: 'Events',
      to: '/staff/events',
      icon: Calendar
    },
    {
      name: 'Check-in',
      to: '/staff/checkin',
      icon: QrCode
    },
    {
      name: 'Audit Logs',
      to: '/staff/audit-logs',
      icon: ClipboardList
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

      {/* Sidebar container */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 w-64 bg-primary-700 text-white flex flex-col transition-transform duration-200 ease-in-out md:translate-x-0 md:static md:inset-auto md:m-3 md:rounded-2xl md:shadow-lg md:shadow-primary-900/15 overflow-hidden',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand / Logo */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-primary-700/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/20">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white block">
                EMS
              </span>
              <span className="text-[10px] tracking-wider text-primary-200 uppercase font-semibold block">
                Staff Portal
              </span>
            </div>
          </div>

          {/* Close button for mobile */}
          <button
            type="button"
            onClick={onClose}
            className="md:hidden p-1.5 rounded-lg text-primary-200 hover:text-white hover:bg-primary-700 focus:outline-none"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => onClose?.()}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                    isActive
                      ? 'bg-white text-primary-800 shadow-sm font-semibold'
                      : 'text-primary-100 hover:bg-primary-700/60 hover:text-white'
                  )
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            )
          })}

          {/* Public Event Catalog link for quick preview */}
          <div className="pt-4 mt-4 border-t border-primary-700/50">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium text-primary-200 hover:bg-primary-700/40 hover:text-white transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              <span>Public Site</span>
            </a>
          </div>
        </nav>

        {/* Bottom User Profile & Logout */}
        <div className="p-4 border-t border-primary-700/50 bg-primary-900/40">
          <div className="flex items-center gap-3 mb-3 px-2">
            <div className="w-9 h-9 rounded-full bg-primary-600 border border-primary-400/40 flex items-center justify-center font-bold text-sm text-white">
              {user?.username ? user.username.charAt(0).toUpperCase() : 'S'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                {user?.username || 'Staff User'}
              </p>
              <p className="text-xs text-primary-300 truncate">
                {user?.role || 'Administrator'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-primary-200 hover:bg-red-500/20 hover:text-red-200 border border-primary-700/50 hover:border-red-400/30 transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  )
}

export default Sidebar
