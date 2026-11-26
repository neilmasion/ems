import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Mail, UserPlus, Copy, Check, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getStaffTeam, inviteStaffMember, revokeStaffInvite, deleteStaffUser } from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Modal from '../../components/ui/Modal'

export const StaffTeam = () => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [email, setEmail] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [memberToRemove, setMemberToRemove] = useState(null)

  useEffect(() => {
    if (user && user.role !== 'organizer') {
      toast.error('Only organizers can manage staff accounts')
      navigate('/staff/dashboard', { replace: true })
    }
  }, [user, navigate])

  const { data, isLoading, isError } = useQuery({
    queryKey: ['staff', 'team'],
    queryFn: getStaffTeam,
    enabled: user?.role === 'organizer'
  })

  const inviteMutation = useMutation({
    mutationFn: inviteStaffMember,
    onSuccess: (res) => {
      toast.success(res.message || 'Invitation sent to inbox')
      setEmail('')
      queryClient.invalidateQueries({ queryKey: ['staff', 'team'] })
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || 'Failed to send invitation')
    }
  })

  const revokeMutation = useMutation({
    mutationFn: revokeStaffInvite,
    onSuccess: () => {
      toast.success('Invitation revoked')
      queryClient.invalidateQueries({ queryKey: ['staff', 'team'] })
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || 'Failed to revoke invitation')
    }
  })

  const deleteUserMutation = useMutation({
    mutationFn: deleteStaffUser,
    onSuccess: () => {
      toast.success('Staff access removed')
      setMemberToRemove(null)
      queryClient.invalidateQueries({ queryKey: ['staff', 'team'] })
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || 'Failed to remove staff access')
    }
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmed = email.trim().toLowerCase()
    if (!/^[^@\s]+@gmail\.com$/i.test(trimmed)) {
      toast.error('Please enter a valid @gmail.com address')
      return
    }
    inviteMutation.mutate({ email: trimmed, role: 'door_staff' })
  }

  const copyLink = async (url, id) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedId(id)
      toast.success('Invite link copied')
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      toast.error('Unable to copy link')
    }
  }

  if (user && user.role !== 'organizer') return null

  const users = (data?.users || []).filter((member) => member.role !== 'organizer')
  const invites = data?.invites || []

  return (
    <PageShell title="Staff Team">
      <div className="space-y-5">
        {/* Top Row: Invite Form + Pending Invitations */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Invite a staff member */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Invite a staff member
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                They get a one-time link by email to set up their own Staff Portal account.
              </p>

              <form onSubmit={handleSubmit} className="mt-5">
                <label
                  htmlFor="staff-invite-email"
                  className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-2"
                >
                  Gmail address
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="staff-invite-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="teammate@gmail.com"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="md"
                    icon={UserPlus}
                    isLoading={inviteMutation.isPending}
                    className="px-5 py-2.5 justify-center shrink-0"
                  >
                    Send invite
                  </Button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5">
                  They join as door staff.
                </p>
              </form>
            </div>
          </div>

          {/* Pending invitations */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs flex flex-col">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-baseline gap-1.5">
              <span>Pending invitations</span>
              <span className="text-sm font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                {invites.length}
              </span>
            </h3>

            {isLoading ? (
              <div className="space-y-2.5 mt-4">
                {[...Array(2)].map((_, i) => (
                  <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : isError ? (
              <p className="text-sm text-red-600 mt-4">Unable to load invitations.</p>
            ) : invites.length === 0 ? (
              <div className="flex-1 flex flex-col justify-center py-8">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  No pending invitations
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Invites you send wait here until they are accepted.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-3">
                {invites.map((inv) => {
                  const inviteUrl = `${window.location.origin}/staff/accept-invite?token=${inv.token}`
                  const isExpired = new Date(inv.expiresAt) <= new Date()
                  return (
                    <div key={inv.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {inv.email}
                          </span>
                          {isExpired && <Badge variant="danger">Expired</Badge>}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Expires {formatManila(inv.expiresAt, 'MMM d, yyyy · h:mm a')}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => copyLink(inviteUrl, inv.id)}
                          title="Copy invite link"
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-primary-600 cursor-pointer"
                        >
                          {copiedId === inv.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => revokeMutation.mutate(inv.id)}
                          disabled={revokeMutation.isPending}
                          title="Revoke invitation"
                          className="p-2 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Row: Active Staff Table */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-6 pt-6 pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-baseline gap-1.5">
              <span>Active staff</span>
              <span className="text-sm font-medium text-slate-400 dark:text-slate-500 tabular-nums">
                {users.length}
              </span>
            </h3>
          </div>

          {isLoading ? (
            <div className="p-6 space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                No active staff yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Invited teammates will appear here once they accept their invite.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((member) => {
                  const isSelf = member.id === user?.id
                  const roleLabel = member.role === 'organizer' ? 'Admin' : 'Door Staff'

                  return (
                    <div key={member.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                            {member.name}
                          </span>
                          {isSelf && <Badge variant="success">You</Badge>}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {member.email || `@${member.username}`}
                        </div>
                        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">
                          {roleLabel}
                        </div>
                      </div>
                      {!isSelf && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setMemberToRemove(member)}
                          className="shrink-0"
                        >
                          Remove access
                        </Button>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
                <thead className="text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                  <tr>
                    <th className="px-6 py-3">Name</th>
                    <th className="px-6 py-3">Email</th>
                    <th className="px-6 py-3">Role</th>
                    <th className="px-6 py-3 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {users.map((member) => {
                    const isSelf = member.id === user?.id
                    const roleLabel = member.role === 'organizer' ? 'Admin' : 'Door Staff'

                    return (
                      <tr
                        key={member.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {member.name}
                            </span>
                            {isSelf && <Badge variant="success">You</Badge>}
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {member.email || `@${member.username}`}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                          {roleLabel}
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          {!isSelf && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setMemberToRemove(member)}
                            >
                              Remove access
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      </div>

      {/* Confirm Remove Access Modal */}
      <Modal
        isOpen={Boolean(memberToRemove)}
        onClose={() => {
          if (!deleteUserMutation.isPending) setMemberToRemove(null)
        }}
        title="Remove staff access"
        description="This will revoke their Staff Portal access immediately."
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Are you sure you want to remove access for{' '}
            <span className="font-semibold text-slate-900 dark:text-white">
              {memberToRemove?.name}
            </span>
            {memberToRemove?.email ? ` (${memberToRemove.email})` : ''}?
          </p>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={deleteUserMutation.isPending}
              onClick={() => setMemberToRemove(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={deleteUserMutation.isPending}
              onClick={() => {
                if (memberToRemove) {
                  deleteUserMutation.mutate(memberToRemove.id)
                }
              }}
            >
              Remove access
            </Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  )
}

export default StaffTeam
