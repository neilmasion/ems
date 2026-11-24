import React, { useState, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ClipboardList,
  Search,
  Filter,
  User,
  Clock,
  FileText,
  ShieldCheck,
  RefreshCw
} from 'lucide-react'
import { getAuditLogs } from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import Badge from '../../components/ui/Badge'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import clsx from 'clsx'

export const AuditLogs = () => {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedAction, setSelectedAction] = useState('ALL')

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['staff', 'auditLogs'],
    queryFn: () => getAuditLogs(),
    refetchInterval: 30000 // auto-refresh every 30s
  })

  // Normalize logs list (ensure most recent first)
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

  // Get color-coded badge for different audit actions
  const getActionBadge = (action = '') => {
    const act = action.toUpperCase()

    if (act.includes('CREATE') || act.includes('ADD')) {
      return <Badge variant="success">{action}</Badge>
    }
    if (act.includes('CHECK_IN') || act.includes('CHECKIN')) {
      return <Badge variant="purple">{action}</Badge>
    }
    if (act.includes('UPDATE') || act.includes('EDIT') || act.includes('PROMOTE')) {
      return <Badge variant="info">{action}</Badge>
    }
    if (act.includes('CANCEL') || act.includes('DELETE') || act.includes('UNDO')) {
      return <Badge variant="danger">{action}</Badge>
    }
    if (act.includes('LOGIN') || act.includes('AUTH')) {
      return <Badge variant="warning">{action}</Badge>
    }

    return <Badge variant="gray">{action}</Badge>
  }

  // Filter logs by search keyword and action
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      const userStr =
        log.user?.username ||
        log.user?.email ||
        log.staffName ||
        log.username ||
        log.userId ||
        ''
      const actionStr = log.action || ''
      const targetStr = log.target || log.targetType || log.entity || ''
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

  const renderDetails = (details) => {
    if (!details) return <span className="text-gray-300">—</span>
    if (typeof details === 'string') return details
    try {
      return JSON.stringify(details)
    } catch {
      return String(details)
    }
  }

  return (
    <PageShell
      title="Audit Logs"
      subtitle="Immutable trail of all staff activities, check-ins, and event alterations"
      action={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => refetch()}
          isLoading={isRefetching}
          icon={RefreshCw}
        >
          Refresh
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Search & Action Filters */}
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="w-full sm:w-80">
            <Input
              type="text"
              placeholder="Search user, action, target, details..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              icon={Search}
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
            {['ALL', 'EVENT', 'CHECK_IN', 'REGISTRATION', 'AUTH'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedAction(cat)}
                className={clsx(
                  'px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors',
                  selectedAction === cat
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Audit Log Table */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-12 text-center text-gray-500 animate-pulse">
              Loading audit logs...
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="text-center py-16 px-4">
              <ClipboardList className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-gray-800">No logs found</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto mt-1">
                {searchTerm || selectedAction !== 'ALL'
                  ? 'No audit log records match your filter criteria.'
                  : 'No system actions have been logged yet.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-600">
                <thead className="bg-gray-50 text-[11px] uppercase font-bold text-gray-400 tracking-wider border-b border-gray-100">
                  <tr>
                    <th className="px-6 py-4">Timestamp</th>
                    <th className="px-6 py-4">Staff User</th>
                    <th className="px-6 py-4">Action</th>
                    <th className="px-6 py-4">Target</th>
                    <th className="px-6 py-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredLogs.map((log, idx) => {
                    const time = log.createdAt || log.timestamp
                    const staffName =
                      log.user?.username ||
                      log.user?.email ||
                      log.staffName ||
                      log.username ||
                      'System / Staff'
                    const target =
                      log.target || log.targetType || log.entity || '—'

                    return (
                      <tr
                        key={log.id || idx}
                        className="hover:bg-gray-50/80 transition-colors"
                      >
                        {/* Timestamp */}
                        <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-700 font-mono">
                          {formatManila(time, 'MMM d, yyyy h:mm:ss a')}
                        </td>

                        {/* Staff User */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-[10px]">
                              {staffName.charAt(0).toUpperCase()}
                            </div>
                            <span className="font-semibold text-gray-900 text-xs">
                              {staffName}
                            </span>
                          </div>
                        </td>

                        {/* Action Badge */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          {getActionBadge(log.action)}
                        </td>

                        {/* Target */}
                        <td className="px-6 py-4 whitespace-nowrap text-xs font-mono text-gray-700 font-medium">
                          {target}
                        </td>

                        {/* Details */}
                        <td className="px-6 py-4 text-xs text-gray-500 font-mono max-w-md truncate">
                          {renderDetails(log.details || log.metadata)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  )
}

export default AuditLogs
