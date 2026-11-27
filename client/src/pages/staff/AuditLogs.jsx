import React, { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ClipboardList,
  Search,
  RefreshCw,
  ChevronDown
} from 'lucide-react'
import { getAuditLogs } from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import { TableRowsSkeleton } from '../../components/ui/Skeleton'
import Button from '../../components/ui/Button'
import clsx from 'clsx'

const ACTION_META = {
  promote: { label: 'Attendee promoted', dot: 'bg-primary-600' },
  auto_promote: { label: 'Attendee promoted', dot: 'bg-primary-600' },
  cancel: { label: 'Registration cancelled', dot: 'bg-red-600' },
  cancel_registration: { label: 'Registration cancelled', dot: 'bg-red-600' },
  undo_checkin: { label: 'Check-in undone', dot: 'bg-amber-600' },
  undo_check_in: { label: 'Check-in undone', dot: 'bg-amber-600' },
  checkin: { label: 'Attendee checked in', dot: 'bg-green-600' },
  check_in: { label: 'Attendee checked in', dot: 'bg-green-600' },
  create_event: { label: 'Event created', dot: 'bg-green-600' },
  update_event: { label: 'Event updated', dot: 'bg-primary-600' },
  update_event_status: { label: 'Event status updated', dot: 'bg-primary-600' },
  invite_staff: { label: 'Staff invited', dot: 'bg-primary-600' },
  revoke_invite: { label: 'Invite revoked', dot: 'bg-amber-600' },
  delete_staff: { label: 'Staff removed', dot: 'bg-red-600' },
  login: { label: 'Staff signed in', dot: 'bg-slate-500' }
}

const getActionDisplay = (action = '') => {
  const key = action.toLowerCase().trim()
  if (ACTION_META[key]) return ACTION_META[key]

  const upper = action.toUpperCase()
  let dot = 'bg-slate-400'
  if (upper.includes('CANCEL') || upper.includes('DELETE') || upper.includes('REMOVE')) {
    dot = 'bg-red-600'
  } else if (upper.includes('UNDO')) {
    dot = 'bg-amber-600'
  } else if (upper.includes('CHECK_IN') || upper.includes('CHECKIN') || upper.includes('CREATE')) {
    dot = 'bg-green-600'
  } else if (upper.includes('PROMOTE') || upper.includes('UPDATE') || upper.includes('INVITE')) {
    dot = 'bg-primary-600'
  }

  const formatted = action
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase())

  return { label: formatted || 'Action', dot }
}

export const AuditLogs = () => {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedAction, setSelectedAction] = useState('ALL')
  const [visibleCount, setVisibleCount] = useState(6)
  const [expandedRows, setExpandedRows] = useState({})

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['staff', 'auditLogs'],
    queryFn: () => getAuditLogs(),
    refetchInterval: 30000
  })

  const logs = useMemo(() => {
    if (!data) return []
    let list = []
    if (Array.isArray(data)) list = data
    else if (Array.isArray(data.logs)) list = data.logs
    else if (Array.isArray(data.data)) list = data.data
    else if (Array.isArray(data.auditLogs)) list = data.auditLogs

    return [...list].sort(
      (a, b) =>
        new Date(b.createdAt || b.timestamp || 0) -
        new Date(a.createdAt || a.timestamp || 0)
    )
  }, [data])

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const userStr =
        log.staffUser?.username ||
        log.staffUser?.email ||
        log.staffUser?.name ||
        log.user?.username ||
        log.user?.email ||
        log.staffName ||
        log.username ||
        log.userId ||
        ''
      const actionStr = log.action || ''
      const targetStr = log.target || log.targetType || log.entity || log.targetId || ''
      const detailsStr =
        typeof log.details === 'string'
          ? log.details
          : JSON.stringify(log.details || log.metadata || '')

      const matchesSearch =
        searchTerm.trim() === '' ||
        userStr.toLowerCase().includes(searchTerm.toLowerCase()) ||
        actionStr.toLowerCase().includes(searchTerm.toLowerCase()) ||
        targetStr.toLowerCase().includes(searchTerm.toLowerCase()) ||
        detailsStr.toLowerCase().includes(searchTerm.toLowerCase())

      const matchesAction =
        selectedAction === 'ALL' ||
        actionStr.toUpperCase().includes(selectedAction.toUpperCase())

      return matchesSearch && matchesAction
    })
  }, [logs, searchTerm, selectedAction])

  const visibleLogs = useMemo(
    () => filteredLogs.slice(0, visibleCount),
    [filteredLogs, visibleCount]
  )

  const groupedLogs = useMemo(() => {
    const groups = []
    visibleLogs.forEach((log) => {
      const dateLabel = formatManila(log.createdAt || log.timestamp, 'MMM d, yyyy') || 'Unknown date'
      const last = groups[groups.length - 1]
      if (last && last.date === dateLabel) {
        last.items.push(log)
      } else {
        groups.push({ date: dateLabel, items: [log] })
      }
    })
    return groups
  }, [visibleLogs])

  const toggleRaw = (id) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const renderDetails = (log) => {
    const details = log.details || log.metadata
    if (details && typeof details === 'object') {
      if (details.reason) {
        return <span>Reason: {details.reason}</span>
      }
      if (details.email) {
        return (
          <span>
            {details.email}
            {details.role ? ` (${details.role})` : ''}
          </span>
        )
      }
      if (details.title) {
        return <span>{details.title}</span>
      }
      if (details.eventId) {
        return (
          <span className="inline-flex items-center gap-1.5">
            <span>Event</span>
            <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md">
              {String(details.eventId).slice(0, 8)}...
            </code>
          </span>
        )
      }
    }

    if (log.targetId) {
      return (
        <span className="inline-flex items-center gap-1.5">
          <span>Event</span>
          <code className="font-mono text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md">
            {String(log.targetId).slice(0, 8)}...
          </code>
        </span>
      )
    }

    if (typeof details === 'string' && details.trim()) {
      return <span>{details}</span>
    }

    return <span className="text-slate-400">—</span>
  }

  const remainingCount = Math.max(0, filteredLogs.length - visibleLogs.length)

  return (
    <PageShell
      title="Audit Logs"
      action={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => refetch()}
          isLoading={isRefetching}
          icon={RefreshCw}
          className="min-h-[44px] md:min-h-0 whitespace-nowrap"
        >
          Refresh
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Search & Action Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search user, action, target, details"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setVisibleCount(6)
              }}
              className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-colors"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-x-auto max-w-full [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {[
              { key: 'ALL', label: 'All' },
              { key: 'EVENT', label: 'Event' },
              { key: 'CHECK_IN', label: 'Check-in' },
              { key: 'REGISTRATION', label: 'Registration' },
              { key: 'AUTH', label: 'Auth' }
            ].map(({ key, label }) => {
              const active = selectedAction === key
              const count =
                key === 'ALL'
                  ? logs.length
                  : logs.filter((l) => (l.action || '').toUpperCase().includes(key)).length
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSelectedAction(key)
                    setVisibleCount(6)
                  }}
                  className={clsx(
                    'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 tabular-nums',
                    active
                      ? 'bg-primary-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  )}
                >
                  <span>{label}</span>
                  <span className={active ? 'text-white/90' : 'text-slate-400 dark:text-slate-500'}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Audit Log Table Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          {isLoading || isRefetching ? (
            <div className="px-6 py-2">
              <TableRowsSkeleton rows={6} />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-16 px-4">
              <ClipboardList className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800 dark:text-white">
                No logs found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
                {searchTerm || selectedAction !== 'ALL'
                  ? 'No audit log records match your filter criteria.'
                  : 'No system actions have been logged yet.'}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {groupedLogs.map((group, groupIdx) => (
                  <div key={group.date}>
                    <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-white text-xs">
                        {group.date}
                      </span>
                      {groupIdx === 0 && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {visibleLogs.length} of {filteredLogs.length} entries
                        </span>
                      )}
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {group.items.map((log, idx) => {
                        const rowId = log.id || `${group.date}-${idx}`
                        const time = log.createdAt || log.timestamp
                        const staffName =
                          log.staffUser?.username ||
                          log.user?.username ||
                          log.user?.email ||
                          log.staffName ||
                          log.username ||
                          'System / Staff'
                        const { label, dot } = getActionDisplay(log.action)
                        const isExpanded = Boolean(expandedRows[rowId])

                        return (
                          <div key={rowId} className="p-4 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className={clsx('w-2 h-2 rounded-full shrink-0', dot)} />
                                <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                                  {label}
                                </span>
                              </div>
                              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                {formatManila(time, 'h:mm a')}
                              </span>
                            </div>

                            <div className="text-xs text-slate-600 dark:text-slate-300 break-words">
                              {renderDetails(log)}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {staffName}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleRaw(rowId)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer shrink-0"
                              >
                                <span>Raw</span>
                                <ChevronDown
                                  className={clsx(
                                    'w-3.5 h-3.5 transition-transform duration-150',
                                    isExpanded && 'rotate-180'
                                  )}
                                />
                              </button>
                            </div>

                            {isExpanded && (
                              <pre className="text-xs font-mono text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200/80 dark:border-slate-700 overflow-x-auto">
                                {JSON.stringify(
                                  {
                                    id: log.id,
                                    action: log.action,
                                    targetId: log.targetId,
                                    staff: staffName,
                                    staffEmail: log.staffUser?.email || log.user?.email || null,
                                    staffId: log.staffUser?.id || log.staffUserId || null,
                                    createdAt: time,
                                    details: log.details || log.metadata || null
                                  },
                                  null,
                                  2
                                )}
                              </pre>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                  <thead className="text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <tr>
                      <th className="px-6 py-3.5">Time</th>
                      <th className="px-6 py-3.5">Action</th>
                      <th className="px-6 py-3.5">Staff</th>
                      <th className="px-6 py-3.5">Details</th>
                      <th className="px-6 py-3.5 text-right" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {groupedLogs.map((group, groupIdx) => (
                      <React.Fragment key={group.date}>
                        {/* Date Group Header Row */}
                        <tr className="bg-slate-50/50 dark:bg-slate-800/30">
                          <td colSpan={4} className="px-6 py-3 font-bold text-slate-900 dark:text-white text-sm">
                            {group.date}
                          </td>
                          <td className="px-6 py-3 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {groupIdx === 0 && (
                              <span>
                                {visibleLogs.length} of {filteredLogs.length} entries shown
                              </span>
                            )}
                          </td>
                        </tr>

                        {group.items.map((log, idx) => {
                          const rowId = log.id || `${group.date}-${idx}`
                          const time = log.createdAt || log.timestamp
                          const staffName =
                            log.staffUser?.username ||
                            log.user?.username ||
                            log.user?.email ||
                            log.staffName ||
                            log.username ||
                            'System / Staff'
                          const { label, dot } = getActionDisplay(log.action)
                          const isExpanded = Boolean(expandedRows[rowId])

                          return (
                            <React.Fragment key={rowId}>
                              <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                  {formatManila(time, 'h:mm a')}
                                </td>

                                <td className="px-6 py-4 whitespace-nowrap">
                                  <div className="flex items-center gap-2.5">
                                    <span className={clsx('w-2 h-2 rounded-full shrink-0', dot)} />
                                    <span className="font-semibold text-slate-900 dark:text-white">
                                      {label}
                                    </span>
                                  </div>
                                </td>

                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700 dark:text-slate-300">
                                  {staffName}
                                </td>

                                <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300 max-w-md truncate">
                                  {renderDetails(log)}
                                </td>

                                <td className="px-6 py-4 whitespace-nowrap text-right">
                                  <button
                                    type="button"
                                    onClick={() => toggleRaw(rowId)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
                                  >
                                    <span>Raw</span>
                                    <ChevronDown
                                      className={clsx(
                                        'w-3.5 h-3.5 transition-transform duration-150',
                                        isExpanded && 'rotate-180'
                                      )}
                                    />
                                  </button>
                                </td>
                              </tr>

                              {isExpanded && (
                                <tr className="bg-slate-50/70 dark:bg-slate-800/30">
                                  <td colSpan={5} className="px-6 py-3">
                                    <pre className="text-xs font-mono text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-700 overflow-x-auto">
                                      {JSON.stringify(
                                        {
                                          id: log.id,
                                          action: log.action,
                                          targetId: log.targetId,
                                          staff: staffName,
                                          staffEmail: log.staffUser?.email || log.user?.email || null,
                                          staffId: log.staffUser?.id || log.staffUserId || null,
                                          createdAt: time,
                                          details: log.details || log.metadata || null
                                        },
                                        null,
                                        2
                                      )}
                                    </pre>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          )
                        })}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {remainingCount > 0 && (
                <div className="py-4 px-6 border-t border-slate-100 dark:border-slate-800 flex justify-center">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setVisibleCount((prev) => prev + 10)}
                    className="tabular-nums"
                  >
                    Load {remainingCount} more {remainingCount === 1 ? 'entry' : 'entries'}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </PageShell>
  )
}

export default AuditLogs
