import React, { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Html5Qrcode } from 'html5-qrcode'
import {
  QrCode,
  Keyboard,
  Camera,
  CheckCircle,
  AlertTriangle,
  History,
  Volume2,
  VolumeX,
  RefreshCw,
  Search
} from 'lucide-react'
import { getStaffEvents, checkIn } from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import StatusResult from '../../components/ui/StatusResult'
import toast from 'react-hot-toast'
import clsx from 'clsx'

export const CheckIn = () => {
  const { id: paramEventId } = useParams()
  const navigate = useNavigate()

  const [selectedEventId, setSelectedEventId] = useState(paramEventId || '')
  const [activeTab, setActiveTab] = useState('manual') // 'manual' | 'camera'
  const [manualCode, setManualCode] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isScanningActive, setIsScanningActive] = useState(false)
  const [cameraError, setCameraError] = useState('')

  // Check-in status result & recent check-ins
  const [checkInResult, setCheckInResult] = useState(null)
  const [recentCheckIns, setRecentCheckIns] = useState([])

  const autoClearTimerRef = useRef(null)
  const qrScannerRef = useRef(null)

  // Fetch events list for selector
  const { data: eventsData, isLoading: isEventsLoading } = useQuery({
    queryKey: ['staff', 'events'],
    queryFn: () => getStaffEvents()
  })

  const events = Array.isArray(eventsData)
    ? eventsData
    : eventsData?.events || eventsData?.data || []

  // Default to first event if none specified
  useEffect(() => {
    if (!selectedEventId && events.length > 0) {
      const activeEvent =
        events.find((e) => e.status === 'PUBLISHED') || events[0]
      setSelectedEventId(activeEvent.id)
    }
  }, [events, selectedEventId])

  // Sync param event id
  useEffect(() => {
    if (paramEventId) {
      setSelectedEventId(paramEventId)
    }
  }, [paramEventId])

  // Clear result timer helper
  const scheduleAutoClear = () => {
    if (autoClearTimerRef.current) {
      clearTimeout(autoClearTimerRef.current)
    }
    autoClearTimerRef.current = setTimeout(() => {
      setCheckInResult(null)
    }, 5000)
  }

  // Play audio beep feedback (optional helper using Web Audio API)
  const playSound = (type) => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)

      if (type === 'success') {
        osc.frequency.setValueAtTime(800, ctx.currentTime)
        osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.15)
        gain.gain.setValueAtTime(0.2, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15)
        osc.start()
        osc.stop(ctx.currentTime + 0.15)
      } else if (type === 'warning' || type === 'error') {
        osc.frequency.setValueAtTime(300, ctx.currentTime)
        osc.frequency.setValueAtTime(200, ctx.currentTime + 0.1)
        gain.gain.setValueAtTime(0.3, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25)
        osc.start()
        osc.stop(ctx.currentTime + 0.25)
      }
    } catch {
      // Audio not permitted or supported
    }
  }

  // Handle process check-in
  const processCheckIn = async (codeToVerify) => {
    const code = codeToVerify?.trim().toUpperCase()
    if (!code) {
      toast.error('Please enter a ticket code.')
      return
    }

    if (!selectedEventId) {
      toast.error('Please select an event first.')
      return
    }

    setIsSubmitting(true)
    scheduleAutoClear()

    try {
      const response = await checkIn(selectedEventId, code)
      const attendeeName =
        response.attendee?.name ||
        response.registration?.name ||
        response.attendeeName ||
        response.name ||
        'Attendee'

      // Check if response indicates waitlist or other status
      const status = (response.status || response.registration?.status || '').toUpperCase()

      if (status === 'WAITLISTED') {
        playSound('warning')
        setCheckInResult({
          type: 'info',
          title: 'Waitlisted Attendee',
          message: `${attendeeName} is currently on the waitlist.`,
          subtext: 'This ticket has not been confirmed for admission.',
          details: {
            'Ticket Code': code,
            Status: 'Waitlisted'
          }
        })
      } else {
        // Success
        playSound('success')
        setCheckInResult({
          type: 'success',
          title: 'Checked In Successfully',
          message: attendeeName,
          subtext: `Ticket: ${code}`,
          details: {
            'Time': formatManila(new Date(), 'h:mm:ss a'),
            'Status': 'Confirmed Admission'
          }
        })

        // Add to recent check-ins
        setRecentCheckIns((prev) => [
          {
            id: Date.now(),
            name: attendeeName,
            code,
            time: new Date(),
            status: 'Checked In'
          },
          ...prev.slice(0, 9)
        ])
      }
    } catch (err) {
      playSound('error')
      const status = err.response?.status
      const data = err.response?.data
      const errorMsg = data?.message || data?.error || ''

      if (
        status === 409 ||
        errorMsg.toLowerCase().includes('already checked in')
      ) {
        // Yellow warning
        const firstTime = data?.checkedInAt || data?.firstCheckIn || ''
        setCheckInResult({
          type: 'warning',
          title: 'Already Checked In',
          message: data?.attendeeName || data?.name || 'Attendee has already been scanned',
          subtext: firstTime
            ? `First checked in at ${formatManila(firstTime, 'h:mm:ss a')}`
            : 'Duplicate scan prevented.',
          details: {
            'Ticket Code': code,
            Notice: 'Duplicate check-in attempt'
          }
        })
      } else if (
        status === 404 ||
        errorMsg.toLowerCase().includes('invalid') ||
        errorMsg.toLowerCase().includes('not found')
      ) {
        // Red error
        setCheckInResult({
          type: 'error',
          title: 'Invalid Ticket',
          message: `Ticket code "${code}" is invalid or does not belong to this event.`,
          subtext: 'Please check code spelling or verify event registration.',
          details: {
            'Ticket Code': code,
            Result: 'Not Found'
          }
        })
      } else if (
        status === 403 ||
        errorMsg.toLowerCase().includes('waitlist')
      ) {
        // Blue info waitlist
        setCheckInResult({
          type: 'info',
          title: 'On Waitlist — Not Confirmed',
          message: data?.attendeeName || 'Waitlisted Attendee',
          subtext: 'This registration is pending seat availability.',
          details: {
            'Ticket Code': code,
            Status: 'Waitlisted'
          }
        })
      } else {
        // General error
        setCheckInResult({
          type: 'error',
          title: 'Verification Failed',
          message: errorMsg || 'An error occurred while validating this ticket.',
          subtext: 'Please retry or check system logs.',
          details: { 'Ticket Code': code }
        })
      }
    } finally {
      setIsSubmitting(false)
      setManualCode('')
    }
  }

  // Camera scanner lifecycle
  useEffect(() => {
    let html5QrCode = null

    if (activeTab === 'camera') {
      setCameraError('')
      const scannerElementId = 'qr-reader-container'

      // Allow DOM element to mount
      const timer = setTimeout(() => {
        try {
          html5QrCode = new Html5Qrcode(scannerElementId)
          qrScannerRef.current = html5QrCode

          const config = {
            fps: 10,
            qrbox: { width: 250, height: 250 },
            aspectRatio: 1.0
          }

          html5QrCode
            .start(
              { facingMode: 'environment' },
              config,
              (decodedText) => {
                // Auto submit on scan
                processCheckIn(decodedText)
              },
              () => {
                // Ignore parse frames
              }
            )
            .then(() => {
              setIsScanningActive(true)
            })
            .catch((err) => {
              console.error('Camera start failed:', err)
              setCameraError(
                'Camera access was denied or is not supported. Please use Manual Entry or grant camera permission.'
              )
              setIsScanningActive(false)
            })
        } catch (err) {
          console.error('QR scanner setup error:', err)
          setCameraError('Unable to initialize camera scanner.')
        }
      }, 300)

      return () => {
        clearTimeout(timer)
        if (html5QrCode && html5QrCode.isScanning) {
          html5QrCode.stop().catch(() => {}).finally(() => {
            html5QrCode.clear()
          })
        }
      }
    } else {
      if (qrScannerRef.current && qrScannerRef.current.isScanning) {
        qrScannerRef.current.stop().catch(() => {}).finally(() => {
          qrScannerRef.current.clear()
        })
      }
      setIsScanningActive(false)
    }
  }, [activeTab, selectedEventId])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (autoClearTimerRef.current) {
        clearTimeout(autoClearTimerRef.current)
      }
      if (qrScannerRef.current && qrScannerRef.current.isScanning) {
        qrScannerRef.current.stop().catch(() => {})
      }
    }
  }, [])

  const selectedEvent = events.find((e) => e.id === selectedEventId)

  return (
    <PageShell
      title="Check-In Desk"
      subtitle="Fast ticket validation via camera scan or manual code lookup"
    >
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Event Selector Dropdown */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs">
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
            Active Event for Check-In
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value)
                setCheckInResult(null)
              }}
              className="flex-1 rounded-xl border border-gray-300 py-2.5 px-3.5 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({formatManila(ev.startsAt || ev.startDate, 'MMM d, yyyy')})
                </option>
              ))}
            </select>

            {selectedEvent && (
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary-50 rounded-xl text-primary-700 text-xs font-semibold whitespace-nowrap border border-primary-100">
                <span>
                  {selectedEvent.checkedInCount ?? 0} /{' '}
                  {selectedEvent.registeredCount ??
                    selectedEvent._count?.registrations ??
                    selectedEvent.capacity ??
                    0}{' '}
                  Checked In
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Tab Selection: Manual Entry vs Camera Scan */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="flex border-b border-gray-200">
            <button
              type="button"
              onClick={() => setActiveTab('manual')}
              className={clsx(
                'flex-1 py-3.5 px-4 text-sm font-bold flex items-center justify-center gap-2 transition-colors',
                activeTab === 'manual'
                  ? 'border-b-2 border-primary-600 text-primary-700 bg-primary-50/40'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              )}
            >
              <Keyboard className="w-4 h-4" />
              <span>Manual Entry</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('camera')}
              className={clsx(
                'flex-1 py-3.5 px-4 text-sm font-bold flex items-center justify-center gap-2 transition-colors',
                activeTab === 'camera'
                  ? 'border-b-2 border-primary-600 text-primary-700 bg-primary-50/40'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              )}
            >
              <Camera className="w-4 h-4" />
              <span>Camera Scan</span>
            </button>
          </div>

          <div className="p-6">
            {/* MANUAL ENTRY TAB */}
            {activeTab === 'manual' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  processCheckIn(manualCode)
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wider">
                    Enter Ticket Code
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      autoFocus
                      placeholder="e.g. TKT-9831A"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                      className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-base font-mono font-bold uppercase tracking-wider text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                    <Button
                      type="submit"
                      size="lg"
                      isLoading={isSubmitting}
                      className="px-6"
                    >
                      Check In
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-gray-400">
                  Tip: Press Enter to submit. Ticket codes are case-insensitive.
                </p>
              </form>
            )}

            {/* CAMERA SCAN TAB */}
            {activeTab === 'camera' && (
              <div className="space-y-4 text-center">
                {cameraError ? (
                  <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                    <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-2" />
                    <p className="font-semibold">{cameraError}</p>
                    <p className="text-xs mt-1 text-red-600">
                      You can switch back to the "Manual Entry" tab to enter codes manually.
                    </p>
                  </div>
                ) : (
                  <div>
                    <div
                      id="qr-reader-container"
                      className="w-full max-w-sm mx-auto overflow-hidden rounded-2xl border-2 border-primary-200 shadow-inner bg-black min-h-[280px]"
                    />
                    <p className="text-xs text-gray-500 mt-3 font-medium">
                      Point camera at attendee QR code. Code will automatically submit.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Status Result Display */}
        {checkInResult && (
          <div className="relative">
            <StatusResult
              type={checkInResult.type}
              title={checkInResult.title}
              message={checkInResult.message}
              subtext={checkInResult.subtext}
              details={checkInResult.details}
            />
            <div className="text-center mt-2">
              <button
                type="button"
                onClick={() => setCheckInResult(null)}
                className="text-xs text-gray-400 hover:text-gray-600 underline"
              >
                Dismiss alert
              </button>
            </div>
          </div>
        )}

        {/* Recent Check-Ins List */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-6">
          <div className="flex items-center gap-2 mb-4">
            <History className="w-5 h-5 text-gray-400" />
            <h3 className="text-sm font-bold text-gray-900">
              Recent Check-Ins (This Session)
            </h3>
          </div>

          {recentCheckIns.length === 0 ? (
            <p className="text-xs text-gray-400 italic py-2">
              No attendees checked in yet in this session.
            </p>
          ) : (
            <div className="divide-y divide-gray-100">
              {recentCheckIns.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-bold text-[10px]">
                      ✓
                    </div>
                    <div>
                      <span className="font-semibold text-gray-900">
                        {item.name}
                      </span>
                      <span className="font-mono text-gray-400 ml-2">
                        {item.code}
                      </span>
                    </div>
                  </div>

                  <span className="text-gray-400 font-mono">
                    {formatManila(item.time, 'h:mm:ss a')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </PageShell>
  )
}

export default CheckIn
