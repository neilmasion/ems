import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Mail, UserPlus, Copy, Check, Trash2, Shield, Users, Clock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { getStaffTeam, inviteStaffMember, revokeStaffInvite, deleteStaffUser } from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import Card from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'

export const StaffTeam = () => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [email, setEmail] = useState('')
  const [role, setRole] = useState('door_staff')
  const [lastInviteResult, setLastInviteResult] = useState(null)
  const [copiedId, setCopiedId] = useState(null)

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
      toast.success(res.message || 'Invitation created')
      setLastInviteResult(res)
      setEmail('')
      setRole('door_staff')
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
      toast.success('Staff account removed')
      queryClient.invalidateQueries({ queryKey: ['staff', 'team'] })
    },
    onError: (err) => {
      toast.error(err.response?.data?.error || 'Failed to remove staff account')
    }
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    const trimmed = email.trim().toLowerCase()
    if (!/^[^@\s]+@gmail\.com$/i.test(trimmed)) {
      toast.error('Please enter a valid @gmail.com address')
      return
    }
    inviteMutation.mutate({ email: trimmed, role })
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

  const users = data?.users || []
  const invites = data?.invites || []

  return (
    <PageShell title="Staff Team">
      <div className="space-y-6">
        {/* Invite Form Card */}
        <Card className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Invite Staff Member</h2>
              <p className="text-xs text-slate-500">
                Send a single-use Gmail invitation so a team member can set up their own Staff Portal account.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Gmail Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teammate@gmail.com"
                  className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
              >
                <option value="door_staff">Door Staff</option>
                <option value="organizer">Organizer (Admin)</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <Button
                type="submit"
                isLoading={inviteMutation.isPending}
                className="w-full justify-center py-2.5"
              >
                <UserPlus className="w-4 h-4 mr-1.5" />
                Send Invite
              </Button>
            </div>
          </form>

          {lastInviteResult?.inviteUrl && (
            <div className="mt-4 p-3.5 rounded-xl bg-primary-50 border border-primary-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-primary-700">
                  Invite link ready ({lastInviteResult.emailSent ? 'email sent' : 'email not configured — share link manually'})
                </p>
                <p className="text-xs text-slate-600 truncate mt-0.5">{lastInviteResult.inviteUrl}</p>
              </div>
              <button
                type="button"
                onClick={() => copyLink(lastInviteResult.inviteUrl, 'latest')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-slate-700 hover:text-primary-600 shrink-0 cursor-pointer"
              >
                {copiedId === 'latest' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === 'latest' ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>
          )}
        </Card>

        {/* Pending Invitations */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Pending Invitations ({invites.length})
              </h3>
            </div>
          </div>

          {isLoading ? (
            <p className="text-sm text-slate-500">Loading invitations...</p>
          ) : isError ? (
            <p className="text-sm text-red-600">Unable to load invitations.</p>
          ) : invites.length === 0 ? (
            <p className="text-sm text-slate-500">No pending invitations.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {invites.map((inv) => {
                const inviteUrl = `${window.location.origin}/staff/accept-invite?token=${inv.token}`
                const isExpired = new Date(inv.expiresAt) <= new Date()
                return (
                  <div key={inv.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900">{inv.email}</span>
                        <Badge variant={inv.role === 'organizer' ? 'primary' : 'neutral'}>
                          {inv.role === 'organizer' ? 'Organizer' : 'Door Staff'}
                        </Badge>
                        {isExpired && <Badge variant="danger">Expired</Badge>}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Expires {formatManila(inv.expiresAt, 'MMM d, yyyy · h:mm a')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyLink(inviteUrl, inv.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-slate-600 hover:text-primary-600 cursor-pointer"
                      >
                        {copiedId === inv.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedId === inv.id ? 'Copied' : 'Copy Link'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => revokeMutation.mutate(inv.id)}
                        disabled={revokeMutation.isPending}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Revoke</span>
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        {/* Active Staff Accounts */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-primary-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Active Staff Accounts ({users.length})
            </h3>
          </div>

          {isLoading ? (
            <p className="text-sm text-slate-500">Loading staff accounts...</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {users.map((member) => {
                const isSelf = member.id === user?.id
                return (
                  <div key={member.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900">{member.name}</span>
                        <span className="text-xs text-slate-500">@{member.username}</span>
                        <Badge variant={member.role === 'organizer' ? 'primary' : 'neutral'}>
                          <Shield className="w-3 h-3 mr-1 inline" />
                          {member.role === 'organizer' ? 'Organizer' : 'Door Staff'}
                        </Badge>
                        {isSelf && <Badge variant="success">You</Badge>}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {member.email || 'Seeded account (no email)'} · Joined {formatManila(member.createdAt, 'MMM d, yyyy')}
                      </p>
                    </div>
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => deleteUserMutation.mutate(member.id)}
                        disabled={deleteUserMutation.isPending}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-xs font-medium text-red-600 hover:bg-red-50 self-start sm:self-auto cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>
    </PageShell>
  )
}

export default StaffTeam
