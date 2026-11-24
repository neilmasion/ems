import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Search, Mail, KeyRound, AlertCircle, ArrowLeft, Ticket as TicketIcon } from 'lucide-react'
import { lookupTicket } from '../../lib/api'
import AttendeeLayout from '../../components/layout/AttendeeLayout'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import toast from 'react-hot-toast'

export const LookupTicket = () => {
  const navigate = useNavigate()
  const [ticketCode, setTicketCode] = useState('')
  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    const cleanCode = ticketCode.trim().toUpperCase()
    const cleanEmail = email.trim().toLowerCase()

    if (!cleanCode) {
      setErrorMessage('Please enter your ticket code.')
      return
    }

    if (!cleanEmail) {
      setErrorMessage('Please enter the email address used during registration.')
      return
    }

    setIsLoading(true)

    try {
      const data = await lookupTicket(cleanCode, cleanEmail)
      const resolvedCode =
        data.ticketCode ||
        data.code ||
        data.ticket?.code ||
        data.registration?.ticketCode ||
        data.registration?.code ||
        cleanCode

      toast.success('Ticket found!')
      navigate(`/ticket/${resolvedCode}`, {
        state: { email: cleanEmail }
      })
    } catch (err) {
      const serverMsg = err.response?.data?.message || err.response?.data?.error
      setErrorMessage(
        serverMsg || 'Ticket not found. Please check your ticket code and email.'
      )
      toast.error('Ticket not found.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AttendeeLayout>
      <div className="max-w-md mx-auto py-8">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-primary-600 transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to all events</span>
        </Link>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 sm:p-8">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center mx-auto mb-3">
              <TicketIcon className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              Find My Ticket
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Enter your ticket code and email to retrieve your event pass.
            </p>
          </div>

          {errorMessage && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-red-800 text-xs">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">
                {errorMessage}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Ticket Code"
              name="ticketCode"
              placeholder="e.g. TKT-9831A"
              required
              value={ticketCode}
              onChange={(e) => {
                setTicketCode(e.target.value.toUpperCase())
                setErrorMessage('')
              }}
              icon={KeyRound}
              helperText="The reference code provided after registration."
            />

            <Input
              label="Email Address"
              name="email"
              type="email"
              placeholder="e.g. maria.santos@example.com"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setErrorMessage('')
              }}
              icon={Mail}
              helperText="Must match the registered attendee email."
            />

            <div className="pt-2">
              <Button
                type="submit"
                size="lg"
                fullWidth
                isLoading={isLoading}
                icon={Search}
              >
                Look Up Ticket
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-6 border-t border-gray-100 text-center">
            <p className="text-xs text-gray-400">
              Can't find your ticket code? Check your inbox or registration email.
            </p>
          </div>
        </div>
      </div>
    </AttendeeLayout>
  )
}

export default LookupTicket
