import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { ShieldCheck, Lock, User, Mail, ArrowRight, AlertCircle } from 'lucide-react'
import { verifyStaffInvite, acceptStaffInvite } from '../../lib/api'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'

export const AcceptInvite = () => {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['staff-invite', token],
    queryFn: () => verifyStaffInvite(token),
    enabled: Boolean(token),
    retry: false
  })

  const invite = data?.invite

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')

    if (password.length < 8) {
      setFormError('Password must be at least 8 characters')
      return
    }
    if (password !== confirmPassword) {
      setFormError('Passwords do not match')
      return
    }

    setSubmitting(true)
    try {
      const res = await acceptStaffInvite({
        token,
        name: name.trim(),
        username: username.trim(),
        password
      })
      toast.success(res.message || 'Account created! Please sign in.')
      navigate('/staff/login', { replace: true })
    } catch (err) {
      setFormError(err.response?.data?.error || 'Unable to create account')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f7fe] dark:bg-[#181818] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/80 shadow-sm p-8">
        <div className="text-center mb-6">
          <Link to="/" className="text-2xl font-extrabold tracking-tight text-primary-700 dark:text-white">
            convene
          </Link>
          <h1 className="mt-3 text-xl font-bold text-slate-900">Staff Account Setup</h1>
          <p className="text-xs text-slate-500 mt-1">
            Complete your invitation to access the Staff Portal
          </p>
        </div>

        {!token ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-center space-y-2">
            <AlertCircle className="w-6 h-6 text-red-600 mx-auto" />
            <p className="text-sm font-semibold text-red-700">Missing invitation token</p>
            <p className="text-xs text-red-600">Please open the invitation link sent to your Gmail.</p>
          </div>
        ) : isLoading ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Verifying your invitation...
          </div>
        ) : isError || !invite ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-center space-y-3">
            <AlertCircle className="w-6 h-6 text-red-600 mx-auto" />
            <p className="text-sm font-semibold text-red-700">
              {error?.response?.data?.error || 'This invitation is invalid or has expired.'}
            </p>
            <Link
              to="/staff/login"
              className="inline-block text-xs font-semibold text-primary-600 hover:underline"
            >
              Go to Staff Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-100 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Mail className="w-3.5 h-3.5 text-primary-600" />
                  {invite.email}
                </span>
                <Badge variant={invite.role === 'organizer' ? 'primary' : 'neutral'}>
                  {invite.role === 'organizer' ? 'Organizer' : 'Door Staff'}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500">
                Invited by {invite.inviterName}
              </p>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {formError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Juan Dela Cruz"
                  className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
              <div className="relative">
                <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="juandelacruz"
                  className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full pl-9 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                />
              </div>
            </div>

            <Button type="submit" isLoading={submitting} className="w-full justify-center py-2.5">
              <span>Create Staff Account</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}

export default AcceptInvite
