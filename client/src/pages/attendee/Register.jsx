import React, { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Calendar,
  MapPin,
  ArrowLeft,
  User,
  Mail,
  Phone,
  AlertCircle,
  CheckCircle2,
  Ticket
} from 'lucide-react'
import { getEvent, sendRegistrationOtp, registerForEvent } from '../../lib/api'
import { formatManila } from '../../lib/date'
import AttendeeLayout from '../../components/layout/AttendeeLayout'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import toast from 'react-hot-toast'

export const Register = () => {
  const { id } = useParams()
  const navigate = useNavigate()

  // Fetch event details for summary header
  const { data, isLoading: isEventLoading } = useQuery({
    queryKey: ['event', id],
    queryFn: () => getEvent(id),
    enabled: Boolean(id)
  })

  const event = data?.event || data?.data || data
  const eventCapacity = Number(event?.capacity) || 0
  const eventConfirmed = event?.confirmedCount ?? event?._count?.registrations ?? 0
  const isEventFull = eventCapacity > 0 && eventConfirmed >= eventCapacity

  // Form State
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    mobileNumber: ''
  })
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')
  const [otpStep, setOtpStep] = useState(false)
  const [otp, setOtp] = useState('')
  const [otpToken, setOtpToken] = useState('')

  // Validation
  const validate = () => {
    const newErrors = {}

    // Full name
    if (!formData.fullName.trim()) {
      newErrors.fullName = 'Full Name is required'
    } else if (formData.fullName.trim().length < 2) {
      newErrors.fullName = 'Full Name must be at least 2 characters'
    }

    // Email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!formData.email.trim()) {
      newErrors.email = 'Email address is required'
    } else if (!emailRegex.test(formData.email.trim())) {
      newErrors.email = 'Please enter a valid email address'
    }

    // Mobile Number (PH format: 09XXXXXXXXX -> 11 digits starting with 09)
    const phMobileRegex = /^09\d{9}$/
    if (!formData.mobileNumber.trim()) {
      newErrors.mobileNumber = 'Mobile number is required'
    } else if (!phMobileRegex.test(formData.mobileNumber.trim())) {
      newErrors.mobileNumber = 'Mobile number must match format 09XXXXXXXXX (11 digits)'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    // Clear field-specific error on change
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
    if (serverError) {
      setServerError('')
    }
  }

  const handleSendOtp = async () => {
    setIsSubmitting(true)
    setServerError('')

    try {
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        mobile: formData.mobileNumber.trim()
      }
      const res = await sendRegistrationOtp(id, payload)
      setOtpToken(res.otpToken)
      setOtpStep(true)
      toast.success(`Verification code sent to ${payload.email}`)
    } catch (err) {
      const status = err.response?.status
      const details = err.response?.data?.details
      const detailMsg = Array.isArray(details) && details.length > 0 ? details.map((d) => d.message).join(', ') : ''
      const msg = detailMsg || err.response?.data?.message || err.response?.data?.error

      if (status === 409) {
        setServerError('This email address is already registered for this event.')
        toast.error('Email already registered.')
      } else if (msg && typeof msg === 'string') {
        setServerError(msg)
        toast.error(msg)
      } else {
        setServerError('Could not send verification code. Please try again.')
        toast.error('Failed to send verification code.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!otpStep) {
      if (!validate()) return
      await handleSendOtp()
      return
    }

    if (!/^\d{6}$/.test(otp.trim())) {
      setServerError('Please enter the 6-digit verification code sent to your email.')
      return
    }

    setIsSubmitting(true)
    setServerError('')

    try {
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        mobile: formData.mobileNumber.trim(),
        otp: otp.trim(),
        otpToken
      }

      const res = await registerForEvent(id, payload)
      if ((res.registration?.status || '').toLowerCase() === 'waitlisted') {
        toast.success(`Added to waitlist (#${res.registration?.waitlistPosition || ''})!`)
      } else {
        toast.success('Registration successful! Redirecting to ticket...')
      }

      // Extract ticket code from API response
      const ticketCode =
        res.ticketCode ||
        res.ticket?.code ||
        res.ticket?.ticketCode ||
        res.registration?.ticketCode ||
        res.registration?.code ||
        res.data?.ticketCode ||
        res.data?.code

      if (ticketCode) {
        navigate(`/ticket/${ticketCode}`, {
          state: {
            email: formData.email.trim().toLowerCase(),
            justRegistered: true
          }
        })
      } else {
        // Fallback to lookup page or event
        navigate('/lookup')
      }
    } catch (err) {
      const status = err.response?.status
      const details = err.response?.data?.details
      const detailMsg = Array.isArray(details) && details.length > 0 ? details.map((d) => d.message).join(', ') : ''
      const msg = detailMsg || err.response?.data?.message || err.response?.data?.error

      if (status === 409) {
        setServerError('This email address is already registered for this event.')
        toast.error('Email already registered.')
      } else if (msg && typeof msg === 'string') {
        setServerError(msg)
        toast.error(msg)
      } else {
        setServerError('Registration failed. Please check your details and try again.')
        toast.error('Registration failed.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AttendeeLayout>
      <div className="space-y-4">
        {/* Navigation */}
        <Link
          to={`/events/${id}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-primary-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to event details</span>
        </Link>

        {/* Two-column fit-to-screen layout */}
        {isEventLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-pulse">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
              <div className="h-36 w-full bg-slate-200/75" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-28 bg-slate-200/75 rounded" />
                <div className="h-6 w-3/4 bg-slate-200/75 rounded" />
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="h-3.5 w-44 bg-slate-200/75 rounded" />
                  <div className="h-3.5 w-52 bg-slate-200/75 rounded" />
                </div>
                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                  <div className="h-3 w-full bg-slate-200/75 rounded" />
                  <div className="h-3 w-5/6 bg-slate-200/75 rounded" />
                </div>
              </div>
            </div>
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="h-3.5 w-24 bg-slate-200/75 rounded" />
                  <div className="h-11 w-full bg-slate-200/75 rounded-xl" />
                </div>
              ))}
              <div className="h-11 w-full bg-slate-200/75 rounded-xl mt-2" />
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Event Summary */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
            {event?.imageUrl && (
              <div className="h-36 w-full bg-slate-100 overflow-hidden">
                <img
                  src={event.imageUrl}
                  alt={event.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-5 space-y-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600">
                  Event Registration
                </span>
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5 leading-snug">
                  {event?.title || 'Loading event...'}
                </h1>
              </div>

              {event && (
                <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2 tabular-nums">
                    <Calendar className="w-4 h-4 text-primary-600 shrink-0" />
                    <span>{formatManila(event.startsAt || event.startDate, 'MMM d, yyyy · h:mm a')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{event.venue || 'TBA'}</span>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
                {isEventFull
                  ? 'This event is currently at full capacity. Submitting this form will place you on the waitlist.'
                  : 'No account required. Once registered, you will receive an instant QR ticket code for door check-in.'}
              </div>
            </div>
          </div>

          {/* Right Column: Registration Form */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4"
          >
            {serverError && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-red-800 text-sm">
                <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold">Unable to register</p>
                  <p className="text-xs text-red-700 mt-0.5">{serverError}</p>
                </div>
              </div>
            )}

            {!otpStep ? (
              <>
                {/* Full Name */}
                <Input
                  label="Full Name"
                  name="fullName"
                  placeholder="e.g. Maria Santos"
                  required
                  value={formData.fullName}
                  onChange={handleChange}
                  error={errors.fullName}
                  icon={User}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Email Address */}
                  <Input
                    label="Email Address"
                    name="email"
                    type="email"
                    placeholder="e.g. maria@example.com"
                    required
                    helperText="We'll send a 6-digit verification code here."
                    value={formData.email}
                    onChange={handleChange}
                    error={errors.email}
                    icon={Mail}
                  />

                  {/* Mobile Number */}
                  <Input
                    label="Mobile Number (PH)"
                    name="mobileNumber"
                    type="tel"
                    placeholder="09XXXXXXXXX"
                    required
                    helperText="Format: 09XXXXXXXXX (11 digits)"
                    value={formData.mobileNumber}
                    onChange={handleChange}
                    error={errors.mobileNumber}
                    icon={Phone}
                  />
                </div>

                <div className="pt-2">
                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    isLoading={isSubmitting}
                    icon={Mail}
                  >
                    Send Verification Code
                  </Button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-primary-50 border border-primary-100 text-sm text-slate-700">
                  <p className="font-semibold text-slate-900">Check your email</p>
                  <p className="text-xs text-slate-600 mt-1">
                    We sent a 6-digit verification code to <span className="font-semibold">{formData.email.trim().toLowerCase()}</span>.
                  </p>
                </div>

                <Input
                  label="6-Digit Verification Code"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  required
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                    if (serverError) setServerError('')
                  }}
                />

                <div className="pt-1 space-y-2.5">
                  <Button
                    type="submit"
                    size="lg"
                    fullWidth
                    isLoading={isSubmitting}
                    icon={Ticket}
                  >
                    Verify &amp; Confirm {isEventFull ? 'Waitlist Entry' : 'Registration'}
                  </Button>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpStep(false)
                        setOtp('')
                        setServerError('')
                      }}
                      className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
                    >
                      Change email
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleSendOtp}
                      className="text-primary-600 hover:text-primary-700 font-semibold underline cursor-pointer disabled:opacity-50"
                    >
                      Resend code
                    </button>
                  </div>
                </div>
              </div>
            )}

            <p className="text-center text-xs text-gray-400">
              By registering, you agree to receive event notices and updates.
            </p>
          </form>
        </div>
        )}
      </div>
    </AttendeeLayout>
  )
}

export default Register
