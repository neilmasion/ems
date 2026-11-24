import React from 'react'
import clsx from 'clsx'
import { CheckCircle2, AlertCircle, XCircle, Info, Clock, AlertTriangle } from 'lucide-react'

export const StatusResult = ({
  type = 'info',
  title,
  message,
  subtext,
  details,
  className
}) => {
  const configs = {
    success: {
      bg: 'bg-green-50 border-green-200 text-green-900',
      iconBg: 'bg-green-100 text-green-600',
      badgeBg: 'bg-green-600 text-white',
      icon: CheckCircle2,
      defaultTitle: 'Checked In Successfully'
    },
    warning: {
      bg: 'bg-amber-50 border-amber-200 text-amber-900',
      iconBg: 'bg-amber-100 text-amber-600',
      badgeBg: 'bg-amber-600 text-white',
      icon: AlertTriangle,
      defaultTitle: 'Already Checked In'
    },
    error: {
      bg: 'bg-red-50 border-red-200 text-red-900',
      iconBg: 'bg-red-100 text-red-600',
      badgeBg: 'bg-red-600 text-white',
      icon: XCircle,
      defaultTitle: 'Invalid Ticket'
    },
    info: {
      bg: 'bg-blue-50 border-blue-200 text-blue-900',
      iconBg: 'bg-blue-100 text-blue-600',
      badgeBg: 'bg-blue-600 text-white',
      icon: Info,
      defaultTitle: 'Waitlisted'
    }
  }

  const current = configs[type] || configs.info
  const Icon = current.icon

  return (
    <div
      className={clsx(
        'rounded-2xl border p-6 text-center transition-all animate-in zoom-in-95 duration-200',
        current.bg,
        className
      )}
    >
      <div className="flex justify-center mb-3">
        <div
          className={clsx(
            'w-16 h-16 rounded-full flex items-center justify-center shadow-inner',
            current.iconBg
          )}
        >
          <Icon className="w-9 h-9" />
        </div>
      </div>

      <h3 className="text-xl font-bold tracking-tight mb-1">
        {title || current.defaultTitle}
      </h3>

      {message && <p className="text-base font-medium opacity-90">{message}</p>}

      {subtext && <p className="text-sm opacity-75 mt-1">{subtext}</p>}

      {details && (
        <div className="mt-4 pt-3 border-t border-current/15 text-xs space-y-1 font-mono opacity-80">
          {Object.entries(details).map(([key, value]) =>
            value ? (
              <div key={key} className="flex justify-between max-w-xs mx-auto">
                <span className="capitalize">{key}:</span>
                <span className="font-semibold">{value}</span>
              </div>
            ) : null
          )}
        </div>
      )}
    </div>
  )
}

export default StatusResult
