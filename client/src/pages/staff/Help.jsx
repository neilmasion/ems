import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/ui/Button'

export const Help = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const isOrganizer = user?.role === 'organizer'

  const guides = [
    {
      title: 'Dashboard',
      to: '/staff/dashboard',
      actionLabel: 'Open dashboard',
      summary:
        'Watch your next event, live registration capacity, waitlist counts and quick actions.',
      steps: [
        'Check the Next event card at the top for live registration progress and spots left.',
        'Use the All, Published and Draft tabs in the events table to filter your list.',
        'Click Publish on a draft event to show it on the public catalog right away.'
      ]
    },
    {
      title: 'Events and attendees',
      to: '/staff/events',
      actionLabel: 'Manage events',
      summary:
        'Create events, change schedules or capacity, filter past events and manage attendee lists.',
      steps: [
        'Click Create event to set the title, venue, start and end time, capacity and starting status (Draft or Published).',
        'Use the Past tab to review archived events that have already ended.',
        'Click Attendees on any row to view registrations, undo check-ins, cancel seats or export a CSV.'
      ]
    },
    {
      title: 'Check-in desk',
      to: '/staff/checkin',
      actionLabel: 'Open check-in',
      summary:
        'Validate attendee tickets at the door using manual ticket code entry or camera QR scanning.',
      steps: [
        'Select the active event from the Event dropdown at the top of the page.',
        'In Type code, enter a ticket code (such as TKT-9831A) and press Enter. Codes are not case sensitive.',
        'In Scan with camera, allow camera access and point at the attendee QR code for automatic check-in.',
        'Watch the Checked in counter and Recent check-ins list on the right to track arrivals during your session.'
      ]
    },
    {
      title: 'Audit logs',
      to: '/staff/audit-logs',
      actionLabel: 'View audit logs',
      summary:
        'Review a chronological record of check-ins, cancellations, waitlist promotions and event changes.',
      steps: [
        'Filter entries by category (Event, Check-in, Registration, Auth) or search by staff name or event ID.',
        'Click Raw on any row to inspect the full JSON payload recorded for that action.',
        'Click Refresh in the top-right corner to fetch the latest activity.'
      ]
    },
    ...(isOrganizer
      ? [
          {
            title: 'Staff team',
            to: '/staff/team',
            actionLabel: 'Manage staff',
            summary: 'Invite door staff via Gmail and manage active staff access.',
            steps: [
              'Enter a teammate @gmail.com address and click Send invite. Invited teammates join as Door Staff.',
              'Unaccepted invites appear under Pending invitations where you can copy the setup link or revoke it.',
              'To revoke an active member’s access, click Remove access and confirm in the dialog.'
            ]
          }
        ]
      : [])
  ]

  const tips = [
    {
      question: 'What happens when an event reaches full capacity?',
      answer:
        'New public registrations are automatically placed on the waitlist in order. If a confirmed attendee cancels, the next person on the waitlist is promoted automatically.'
    },
    {
      question: 'Why does a ticket say "Already Checked In"?',
      answer:
        'Each ticket code can only be checked in once to prevent duplicate entry. If a check-in was recorded by mistake, you can undo it from the event’s Attendees list.'
    },
    {
      question: 'What is the difference between Draft, Published, and Past events?',
      answer:
        'Draft events are hidden from attendees while you prepare details. Published events appear on the public site for registration. Past events are events whose end time has already passed.'
    }
  ]

  return (
    <PageShell title="Help">
      <div className="space-y-5">
        {/* Main Guide Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
          {guides.map((guide) => (
            <div
              key={guide.title}
              className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start"
            >
              {/* Left Column: Title, Summary, Action Button */}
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

              {/* Right Column: Numbered Steps */}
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
    </PageShell>
  )
}

export default Help
