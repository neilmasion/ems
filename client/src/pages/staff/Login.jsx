import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { Lock, User, AlertCircle, ArrowLeft, Eye, EyeOff, Mail, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { forgotPassword } from '../../lib/api'
import toast from 'react-hot-toast'

export const Login = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, isAuthenticated, user } = useAuth()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [isForgotMode, setIsForgotMode] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetSent, setResetSent] = useState(false)
  const [resetLoading, setResetLoading] = useState(false)

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      const target = user?.role === 'organizer' ? '/staff/dashboard' : '/staff/checkin'
      navigate(target, { replace: true })
    }
  }, [isAuthenticated, user, navigate])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    if (!username.trim() || !password) {
      setErrorMessage('Please enter both username and password.')
      return
    }

    setIsLoading(true)

    try {
      const data = await login({ username: username.trim(), password })
      const role = data?.user?.role || data?.data?.user?.role
      const defaultPath = role === 'organizer' ? '/staff/dashboard' : '/staff/checkin'
      const from = location.state?.from?.pathname || defaultPath
      toast.success('Signed in successfully!')
      navigate(from, { replace: true })
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Invalid username or password. Please try again.'
      setErrorMessage(msg)
      toast.error('Authentication failed')
    } finally {
      setIsLoading(false)
    }
  }

  const handleForgotSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')
    if (!resetEmail.trim()) {
      setErrorMessage('Please enter your staff email address.')
      return
    }
    setResetLoading(true)
    try {
      await forgotPassword(resetEmail.trim())
      setResetSent(true)
    } catch (err) {
      setErrorMessage(err.response?.data?.error || 'Unable to send reset link.')
    } finally {
      setResetLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f4f7fe]">
      {/* Left Brand / Info Panel */}
      <div className="lg:w-[46%] bg-primary-800 text-white px-8 py-8 sm:px-12 lg:px-14 lg:py-12 flex flex-col justify-between shrink-0">
        <div>
          <Link to="/" className="inline-block text-xl font-extrabold tracking-tight text-white">
            convene
          </Link>
        </div>

        <div className="my-10 lg:my-auto max-w-sm">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Staff portal
          </h1>
          <p className="mt-3 text-sm text-primary-100 leading-relaxed">
            Check in guests, manage events, and track registrations in one place.
          </p>
          <div className="mt-6">
            <Link
              to="/events"
              className="inline-flex items-center gap-2 text-xs font-semibold text-white/90 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to public events</span>
            </Link>
          </div>
        </div>

        <div className="hidden lg:block" />
      </div>

      {/* Right Sign-In Form Panel */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 sm:px-12">
        <div className="w-full max-w-sm">
          {isForgotMode ? (
            <>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Reset password
              </h2>
              <p className="mt-1.5 text-xs text-slate-500">
                Enter your staff email and we&apos;ll send you a reset link.
              </p>

              {errorMessage && (
                <div className="mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-800 text-xs">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <div className="font-medium leading-relaxed">{errorMessage}</div>
                </div>
              )}

              {resetSent ? (
                <div className="mt-6 p-4 rounded-xl bg-green-50 border border-green-200 text-xs text-green-800 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-green-900">
                    <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                    <span>Check your inbox</span>
                  </div>
                  <p className="leading-relaxed">
                    If an account with <span className="font-semibold">{resetEmail}</span> exists, a password reset link has been sent.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="reset-email"
                      className="block text-xs font-semibold text-slate-800 mb-1.5"
                    >
                      Staff email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reset-email"
                        type="email"
                        required
                        placeholder="teammate@gmail.com"
                        value={resetEmail}
                        onChange={(e) => {
                          setResetEmail(e.target.value)
                          setErrorMessage('')
                        }}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full py-2.5 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    {resetLoading ? 'Sending...' : 'Send reset link'}
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsForgotMode(false)
                  setResetSent(false)
                  setErrorMessage('')
                }}
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to sign in</span>
              </button>
            </>
          ) : (
            <>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Sign in
              </h2>
              <p className="mt-1.5 text-xs text-slate-500">
                Use your staff username or email.
              </p>

              {errorMessage && (
                <div className="mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-800 text-xs">
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                  <div className="font-medium leading-relaxed">{errorMessage}</div>
                </div>
              )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                Username or email
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  placeholder="Your username or email"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    setErrorMessage('')
                  }}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setErrorMessage('')
                  }}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotMode(true)
                    setResetSent(false)
                    setErrorMessage('')
                  }}
                  className="text-xs font-medium text-primary-600 hover:text-primary-700 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
              >
                {isLoading ? 'Signing in...' : 'Sign in'}
              </button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-xs text-slate-500 leading-relaxed">
              Need access? Contact the event administrator.
            </p>
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default Login
