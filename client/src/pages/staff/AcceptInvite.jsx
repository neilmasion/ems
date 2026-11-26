import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Eye, EyeOff, AlertCircle } from 'lucide-react'
import { verifyStaffInvite, acceptStaffInvite } from '../../lib/api'
import Button from '../../components/ui/Button'

export const AcceptInvite = () => {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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

    if (username.trim().length < 3) {
      setFormError('Username must be at least 3 characters')
      return
    }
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
    <div className="min-h-screen bg-[#f4f7fe] dark:bg-slate-950 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        {!token ? (
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/50 text-center space-y-2 shadow-xs">
            <AlertCircle className="w-6 h-6 text-red-600 mx-auto" />
            <p className="text-sm font-semibold text-red-700 dark:text-red-400">
              Missing invitation token
            </p>
            <p className="text-xs text-red-600 dark:text-red-400">
              Please open the invitation link sent to your Gmail.
            </p>
          </div>
        ) : isLoading ? (
          <div className="space-y-4">
            <div className="h-7 w-56 bg-slate-200/70 dark:bg-slate-800 rounded-lg animate-pulse" />
            <div className="h-4 w-72 bg-slate-200/70 dark:bg-slate-800 rounded-md animate-pulse" />
            <div className="space-y-3 pt-4">
              <div className="h-11 bg-slate-200/70 dark:bg-slate-800 rounded-xl animate-pulse" />
              <div className="h-11 bg-slate-200/70 dark:bg-slate-800 rounded-xl animate-pulse" />
              <div className="h-11 bg-slate-200/70 dark:bg-slate-800 rounded-xl animate-pulse" />
            </div>
          </div>
        ) : isError || !invite ? (
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/50 text-center space-y-3 shadow-xs">
            <AlertCircle className="w-6 h-6 text-red-600 mx-auto" />
            <p className="text-sm font-semibold text-red-700 dark:text-red-400">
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
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Create your staff account
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              {invite.inviterName} invited you to join the Staff Portal as{' '}
              {invite.role === 'organizer' ? 'organizer' : 'door staff'}.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5">
                  Invited email
                </label>
                <input
                  type="email"
                  readOnly
                  value={invite.email}
                  className="w-full px-3.5 py-2.5 bg-slate-200/60 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-700 dark:text-slate-300 focus:outline-none cursor-default"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  You will use this to sign in.
                </p>
              </div>

              <div>
                <label
                  htmlFor="invite-username"
                  className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="invite-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="juandelacruz"
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>

              <div>
                <label
                  htmlFor="invite-password"
                  className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="invite-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  At least 8 characters.
                </p>
              </div>

              <div>
                <label
                  htmlFor="invite-confirm-password"
                  className="block text-xs font-semibold text-slate-900 dark:text-slate-200 mb-1.5"
                >
                  Confirm password
                </label>
                <input
                  id="invite-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>

              <div className="pt-1">
                <Button
                  type="submit"
                  size="md"
                  isLoading={submitting}
                  className="w-full justify-center py-2.5"
                >
                  Create account
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}

export default AcceptInvite
