import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Mail, KeyRound, AlertCircle, QrCode, ShieldCheck } from 'lucide-react'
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
    <AttendeeLayout title="Find My Ticket">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Lookup Card */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-lg font-bold text-slate-900">
              Retrieve your QR ticket
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Enter your ticket code and the email address you used to register.
            </p>
          </div>

          {errorMessage && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-start gap-3 text-red-800 dark:text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">
                {errorMessage}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Ticket Code"
              name="ticketCode"
              placeholder="e.g. CDM-7K3P9Q"
              required
              value={ticketCode}
              onChange={(e) => {
                setTicketCode(e.target.value.toUpperCase())
                setErrorMessage('')
              }}
              error={errorMessage ? 'Invalid ticket code or email' : ''}
              icon={KeyRound}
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
        </div>

        {/* Side Info Panel matching dashboard layout */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Ready for check-in
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Once found, show the QR code on your phone at the event entrance for instant check-in.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Privacy protected
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Both your ticket code and registered email are required so only you can view your pass.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AttendeeLayout>
  )
}

export default LookupTicket
