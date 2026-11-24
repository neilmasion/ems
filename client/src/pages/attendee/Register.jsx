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
import { getEvent, registerForEvent } from '../../lib/api'
import { formatManila } from '../../lib/date'
import { saveTicket } from '../../lib/myTickets'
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

  // Form State
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    mobileNumber: ''
  })
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')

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

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return

    setIsSubmitting(true)
    setServerError('')

    try {
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        mobile: formData.mobileNumber.trim()
      }

      const res = await registerForEvent(id, payload)
      toast.success('Registration successful! Redirecting to ticket...')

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
        saveTicket(id, {
          ticketCode,
          email: formData.email.trim().toLowerCase(),
          status: res.registration?.status || 'confirmed',
          waitlistPosition: res.registration?.waitlistPosition || null
        })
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
      <div className="max-w-xl mx-auto py-4">
        {/* Navigation */}
        <Link
          to={`/events/${id}`}
          className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-primary-600 transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to event details</span>
        </Link>

        {/* Card Container */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          {/* Event Header Summary */}
          <div className="p-6 bg-gradient-to-r from-primary-900 to-indigo-900 text-white">
            <span className="text-xs font-bold uppercase tracking-wider text-primary-200">
              Event Registration
            </span>
            <h1 className="text-xl sm:text-2xl font-bold mt-1">
              {event?.title || 'Loading event...'}
            </h1>

            {event && (
              <div className="mt-3 flex flex-col gap-1 text-xs text-primary-100">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{formatManila(event.startsAt || event.startDate, 'MMM d, yyyy · h:mm a')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{event.venue || 'TBA'}</span>
                </div>
              </div>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
            {serverError && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-red-800 text-sm">
                <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold">Unable to register</p>
                  <p className="text-xs text-red-700 mt-0.5">{serverError}</p>
                </div>
              </div>
            )}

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

            {/* Email Address */}
            <Input
              label="Email Address"
              name="email"
              type="email"
              placeholder="e.g. maria.santos@example.com"
              required
              helperText="Your ticket and confirmation will be sent here."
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

            <div className="pt-4">
              <Button
                type="submit"
                size="lg"
                fullWidth
                isLoading={isSubmitting}
                icon={Ticket}
              >
                Confirm Registration
              </Button>
            </div>

            <p className="text-center text-xs text-gray-400 mt-4">
              By registering, you agree to receive event notices and updates.
            </p>
          </form>
        </div>
      </div>
    </AttendeeLayout>
  )
}

export default Register
