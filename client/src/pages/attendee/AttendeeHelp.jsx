import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import AttendeeLayout from '../../components/layout/AttendeeLayout'
import Button from '../../components/ui/Button'

export const AttendeeHelp = () => {
  const navigate = useNavigate()

  const guides = [
    {
      title: 'Browse and filter events',
      to: '/events',
      actionLabel: 'Browse events',
      summary:
        'Find upcoming events, filter by location or date, and check real-time seat availability.',
      steps: [
        'Use the All, Upcoming, and Past tabs to switch between active and finished events.',
        'Search by event title or venue, or pick a city from the location selector.',
        'Check the seat badge on each card (for example, 27 of 30 left or Full) before registering.'
      ]
    },
    {
      title: 'Register for an event',
      to: '/events',
      actionLabel: 'View events',
      summary:
        'Reserve your seat in seconds and receive your unique ticket code and QR pass.',
      steps: [
        'Open an event card and click Register Now to open the registration form.',
        'Enter your full name, email address, and mobile number, then submit.',
        'Save your ticket code (such as TKT-9831A) and QR code — a copy is also sent to your email.'
      ]
    },
    {
      title: 'Find your ticket',
      to: '/lookup',
      actionLabel: 'Find my ticket',
      summary:
        'Lost your QR pass? Look up your registration anytime using your email or ticket code.',
      steps: [
        'Open Find My Ticket from the sidebar.',
        'Enter the email address you used to register or your ticket code.',
        'View your digital pass and present the QR code at the event entrance for fast check-in.'
      ]
    }
  ]

  const tips = [
    {
      question: 'What happens if an event is marked Full?',
      answer:
        'You can still join the waitlist on the registration page. If a confirmed attendee cancels their seat, the next person on the waitlist is automatically promoted and notified by email.'
    },
    {
      question: 'Do I need an account to register for events?',
      answer:
        'No. Public attendees can register directly without creating an account. Your ticket code and email are all you need.'
    },
    {
      question: 'What should I bring to the venue?',
      answer:
        'Bring your digital ticket (QR code or ticket code) on your phone. Door staff will scan it at check-in.'
    }
  ]

  return (
    <AttendeeLayout title="Help">
      <div className="space-y-5">
        {/* Main Guide Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
          {guides.map((guide) => (
            <div
              key={guide.title}
              className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start"
            >
              <div className="lg:col-span-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {guide.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {guide.summary}
                </p>
                <div className="mt-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(guide.to)}
                  >
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span>{guide.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </span>
                  </Button>
                </div>
              </div>

              <ol className="lg:col-span-8 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                {guide.steps.map((step, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span className="text-xs font-bold text-primary-600 dark:text-primary-400 tabular-nums w-4 shrink-0 mt-1">
                      {index + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>

        {/* Common Questions */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Common questions
          </h3>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-3">
            {tips.map((item) => (
              <div key={item.question} className="py-4 first:pt-2 last:pb-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {item.question}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AttendeeLayout>
  )
}

export default AttendeeHelp
