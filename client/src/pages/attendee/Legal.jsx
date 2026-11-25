import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Shield, FileText } from 'lucide-react'
import AttendeeLayout from '../../components/layout/AttendeeLayout'

export const Legal = ({ type = 'privacy' }) => {
  const isPrivacy = type === 'privacy'

  return (
    <AttendeeLayout title={isPrivacy ? 'Privacy Policy' : 'Terms of Service'}>
      <div className="max-w-3xl mx-auto space-y-5">
        <Link
          to="/events"
          className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-primary-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to events</span>
        </Link>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
              {isPrivacy ? <Shield className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
              </h1>
              <p className="text-xs text-slate-500">
                Effective Date: November 2026 · EMS Cebu Events
              </p>
            </div>
          </div>

          {isPrivacy ? (
            <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
              <p>
                We collect only the information required to issue your event ticket and manage event check-in: your full name, email address, and mobile number.
              </p>
              <h2 className="text-sm font-bold text-slate-900 pt-2">How We Use Your Data</h2>
              <p>
                Your contact details are used solely to generate your unique QR ticket, verify your registration during ticket lookup, notify you of waitlist promotions, and confirm door check-in.
              </p>
              <h2 className="text-sm font-bold text-slate-900 pt-2">Cookies & Storage</h2>
              <p>
                EMS does not use third-party advertising or tracking cookies. Ticket lookup does not require an account, and staff sessions use secure token authentication.
              </p>
              <h2 className="text-sm font-bold text-slate-900 pt-2">Data Protection</h2>
              <p>
                Attendee contact details are never exposed on public event pages and are accessible only to authorized event staff for check-in operations.
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
              <p>
                By registering for an event through EMS, you agree to provide accurate contact information and abide by the rules of the event venue and organizers.
              </p>
              <h2 className="text-sm font-bold text-slate-900 pt-2">Tickets & Capacity</h2>
              <p>
                Registrations are confirmed on a first-come, first-served basis up to each event&apos;s published capacity. When an event is full, additional registrations are placed on the waitlist and promoted automatically if a confirmed spot opens.
              </p>
              <h2 className="text-sm font-bold text-slate-900 pt-2">Check-In</h2>
              <p>
                Each QR ticket code is valid for a single check-in. Please keep your ticket code private and present it at the venue entrance.
              </p>
            </div>
          )}
        </div>
      </div>
    </AttendeeLayout>
  )
}

export default Legal
