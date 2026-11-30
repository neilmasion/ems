import React, { useState, useEffect, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Html5Qrcode } from 'html5-qrcode'
import {
  Keyboard,
  Camera,
  Check,
  AlertTriangle,
  AlertCircle
} from 'lucide-react'
import { getStaffEvents, checkIn } from '../../lib/api'
import { formatManila } from '../../lib/date'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/ui/Button'
import StatusResult from '../../components/ui/StatusResult'
import toast from 'react-hot-toast'
import clsx from 'clsx'

export const CheckIn = () => {
  const { id: paramEventId } = useParams()
  const queryClient = useQueryClient()

  const [selectedEventId, setSelectedEventId] = useState(paramEventId || '')
  const [activeTab, setActiveTab] = useState('manual') // 'manual' | 'camera'
  const [manualCode, setManualCode] = useState('')
  const [manualError, setManualError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCapturing, setIsCapturing] = useState(false)
  const [capturedFrameUrl, setCapturedFrameUrl] = useState('')
  const [cameraError, setCameraError] = useState('')

  // Check-in status result & recent check-ins
  const [checkInResult, setCheckInResult] = useState(null)
  const [recentCheckIns, setRecentCheckIns] = useState([])

  const scanCooldownTimerRef = useRef(null)
  const qrScannerRef = useRef(null)
  const scanLockRef = useRef(false)
  const lastScannedRef = useRef({ code: '', time: 0 })

  // Fetch events list for selector
  const { data: eventsData, isLoading: isEventsLoading } = useQuery({
    queryKey: ['staff', 'events'],
    queryFn: () => getStaffEvents()
  })

  const events = Array.isArray(eventsData)
    ? eventsData
    : eventsData?.events || eventsData?.data || []

  // Default to soonest upcoming published event if none specified
  useEffect(() => {
    if (!selectedEventId && events.length > 0) {
      const now = Date.now()
      const published = events.filter((e) => (e.status || '').toUpperCase() === 'PUBLISHED')
      const upcoming = published
        .filter((e) => new Date(e.startsAt || e.startDate).getTime() >= now)
        .sort((a, b) => new Date(a.startsAt || a.startDate) - new Date(b.startsAt || b.startDate))
      const activeEvent = upcoming[0] || published[0] || events[0]
      setSelectedEventId(activeEvent.id)
    }
  }, [events, selectedEventId])

  // Sync param event id
  useEffect(() => {
    if (paramEventId) {
      setSelectedEventId(paramEventId)
    }
  }, [paramEventId])

  // Capture current video frame as a frozen image and pause live scanner
  const freezeCameraFrame = () => {
    try {
      const container = document.getElementById('qr-reader-container')
      const video = container?.querySelector('video')
      if (video && video.videoWidth && video.videoHeight) {
        const canvas = document.createElement('canvas')
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
        setCapturedFrameUrl(canvas.toDataURL('image/jpeg', 0.9))
      }
      if (qrScannerRef.current?.isScanning) {
        qrScannerRef.current.pause(true)
      }
    } catch {
      // Ignore pause/capture errors
    }
  }

  const handleRetryScan = () => {
    if (scanCooldownTimerRef.current) {
      clearTimeout(scanCooldownTimerRef.current)
    }
    setCheckInResult(null)
    setCapturedFrameUrl('')
    scanLockRef.current = false
    lastScannedRef.current = { code: '', time: 0 }
    try {
      if (qrScannerRef.current) {
        qrScannerRef.current.resume()
      }
    } catch {
      // Ignore resume errors if not paused
    }
  }

  // Keep result banner visible until Retry is clicked or event changes
  const scheduleScanCooldown = () => {}

  // Play audio beep feedback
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
  const processCheckIn = async (codeToVerify, isCameraScan = false) => {
    const code = codeToVerify?.trim().toUpperCase()
    if (!code) {
      setManualError('Please enter a ticket code.')
      toast.error('Please enter a ticket code.')
      scanLockRef.current = false
      return
    }
    setManualError('')

    if (!selectedEventId) {
      toast.error('Please select an event first.')
      scanLockRef.current = false
      return
    }

    setIsSubmitting(true)
    scheduleScanCooldown(isCameraScan)

    try {
      const response = await checkIn(selectedEventId, code)
      const attendeeName =
        response.registration?.fullName ||
        response.attendee?.name ||
        response.registration?.name ||
        response.attendeeName ||
        response.name ||
        'Attendee'

      const resultType = (response.result || '').toLowerCase()
      const status = (response.status || response.registration?.status || '').toUpperCase()

      if (resultType === 'already_checked_in') {
        playSound('warning')
        const firstTime =
          response.checkedInAt ||
          response.registration?.checkedInAt ||
          response.firstCheckIn ||
          ''
        setCheckInResult({
          type: 'warning',
          title: 'Already Checked In',
          message: attendeeName,
          subtext: firstTime
            ? `First checked in at ${formatManila(firstTime, 'h:mm:ss a')}`
            : 'Duplicate scan prevented.',
          details: {
            'Ticket Code': code,
            Notice: 'Duplicate check-in attempt'
          }
        })
      } else if (resultType === 'on_waitlist' || status === 'WAITLISTED') {
        playSound('warning')
        setCheckInResult({
          type: 'error',
          title: 'On Waitlist — Not Confirmed',
          message: attendeeName,
          subtext: 'This ticket has not been confirmed for admission.',
          details: {
            'Ticket Code': code,
            Status: 'Waitlisted'
          }
        })
      } else if (resultType === 'cancelled') {
        playSound('error')
        setCheckInResult({
          type: 'error',
          title: 'Cancelled',
          message: attendeeName,
          subtext: 'This registration has been cancelled and cannot be checked in.',
          details: {
            'Ticket Code': code,
            Status: 'Cancelled'
          }
        })
      } else if (resultType === 'invalid_ticket') {
        playSound('error')
        setCheckInResult({
          type: 'error',
          title: 'Invalid Ticket',
          message: response.message || `Ticket code "${code}" is invalid or does not belong to this event.`,
          subtext: 'Please check code spelling or verify event registration.',
          details: {
            'Ticket Code': code,
            Result: 'Invalid'
          }
        })
      } else {
        playSound('success')
        setCheckInResult({
          type: 'success',
          title: 'Checked In Successfully',
          message: attendeeName,
          subtext: `Ticket: ${code}`,
          details: {
            Time: formatManila(response.checkedInAt || new Date(), 'h:mm:ss a'),
            Status: 'Confirmed Admission'
          }
        })

        setRecentCheckIns((prev) => [
          {
            id: Date.now(),
            name: attendeeName,
            code,
            time: new Date()
          },
          ...prev.slice(0, 9)
        ])

        queryClient.invalidateQueries({ queryKey: ['staff', 'events'] })
        queryClient.invalidateQueries({ queryKey: ['staff', 'dashboard'] })
      }
    } catch (err) {
      playSound('error')
      const status = err.response?.status
      const data = err.response?.data
      const errorMsg = data?.message || data?.error || ''
      const attendeeName =
        data?.registration?.fullName ||
        data?.attendeeName ||
        data?.name ||
        ''

      if (
        status === 409 ||
        errorMsg.toLowerCase().includes('already checked in')
      ) {
        const firstTime = data?.checkedInAt || data?.firstCheckIn || ''
        setCheckInResult({
          type: 'warning',
          title: 'Already Checked In',
          message: attendeeName || 'Attendee has already been scanned',
          subtext: firstTime
            ? `First checked in at ${formatManila(firstTime, 'h:mm:ss a')}`
            : 'Duplicate scan prevented.',
          details: {
            'Ticket Code': code,
            Notice: 'Duplicate check-in attempt'
          }
        })
      } else if (data?.result === 'not_event_day') {
        setCheckInResult({
          type: 'error',
          title: 'Not Event Day',
          message: errorMsg || 'Check-in is only available on the scheduled event day.',
          subtext: 'Check-in is restricted to the event date (Asia/Manila).',
          details: {
            'Ticket Code': code
          }
        })
      } else if (data?.result === 'wrong_event' && data?.ticketEventTitle) {
        setCheckInResult({
          type: 'warning',
          title: 'Wrong Event Selected',
          message: `Ticket "${code}" belongs to "${data.ticketEventTitle}".`,
          subtext: 'Switch to that event to check in this attendee.',
          ticketEventId: data.ticketEventId,
          ticketEventTitle: data.ticketEventTitle,
          details: {
            'Ticket Code': code,
            'Ticket Event': data.ticketEventTitle
          }
        })
      } else if (
        status === 404 ||
        errorMsg.toLowerCase().includes('invalid') ||
        errorMsg.toLowerCase().includes('not found')
      ) {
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
        setCheckInResult({
          type: 'error',
          title: 'On Waitlist — Not Confirmed',
          message: attendeeName || 'Waitlisted Attendee',
          subtext: 'This registration is pending seat availability.',
          details: {
            'Ticket Code': code,
            Status: 'Waitlisted'
          }
        })
      } else if (status === 429) {
        setCheckInResult({
          type: 'warning',
          title: 'Too Many Attempts',
          message: errorMsg || 'Too many check-in requests. Please wait a moment.',
          subtext: 'Rate limiting is active to prevent brute-force guesses.',
          details: { 'Ticket Code': code }
        })
      } else {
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

  // Manual snapshot capture & scan from the live camera video feed
  const handleCaptureAndScan = async () => {
    if (isCapturing || isSubmitting) return
    const container = document.getElementById('qr-reader-container')
    const video = container?.querySelector('video')
    if (!video || !video.videoWidth || !video.videoHeight) {
      toast.error('Camera is still starting. Please wait a moment.')
      return
    }

    setIsCapturing(true)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext('2d')
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95))
      if (!blob) {
        toast.error('Could not capture camera frame.')
        return
      }

      const file = new File([blob], 'capture.jpg', { type: 'image/jpeg' })
      const scanner = qrScannerRef.current || new Html5Qrcode('qr-reader-container')
      const decodedText = await scanner.scanFile(file, false)
      if (decodedText) {
        scanLockRef.current = true
        lastScannedRef.current = { code: decodedText.trim().toUpperCase(), time: Date.now() }
        await processCheckIn(decodedText, true)
      }
    } catch {
      toast.error('No QR code detected in frame. Move closer or adjust lighting.')
    } finally {
      setIsCapturing(false)
    }
  }

  // Camera scanner lifecycle
  useEffect(() => {
    let isCancelled = false
    let html5QrCode = null
    const scannerElementId = 'qr-reader-container'

    const stopScannerSafely = (scanner) => {
      if (!scanner) return
      try {
        if (scanner.isScanning) {
          scanner
            .stop()
            .then(() => {
              try {
                if (document.getElementById(scannerElementId)) {
                  scanner.clear()
                }
              } catch {
                // Ignore DOM clear errors if container already unmounted
              }
            })
            .catch(() => {})
        } else {
          try {
            if (document.getElementById(scannerElementId)) {
              scanner.clear()
            }
          } catch {
            // Ignore
          }
        }
      } catch {
        // Ignore scanner state errors
      }
    }

    if (activeTab === 'camera') {
      setCameraError('')

      const timer = setTimeout(() => {
        if (isCancelled || !document.getElementById(scannerElementId)) return

        try {
          html5QrCode = new Html5Qrcode(scannerElementId, {
            experimentalFeatures: {
              useBarCodeDetectorIfSupported: true
            }
          })
          qrScannerRef.current = html5QrCode

          const config = {
            fps: 30,
            disableFlip: false
          }

          html5QrCode
            .start(
              { facingMode: 'environment' },
              config,
              (decodedText) => {
                if (isCancelled) return
                const normalized = decodedText?.trim().toUpperCase() || ''
                const now = Date.now()
                if (
                  scanLockRef.current ||
                  (normalized &&
                    lastScannedRef.current.code === normalized &&
                    now - lastScannedRef.current.time < 5000)
                ) {
                  return
                }
                scanLockRef.current = true
                lastScannedRef.current = { code: normalized, time: now }
                freezeCameraFrame()
                processCheckIn(decodedText, true)
              },
              () => {}
            )
            .then(() => {
              // If user navigated away or switched tabs while permission prompt was open, stop immediately
              if (isCancelled) {
                stopScannerSafely(html5QrCode)
              }
            })
            .catch((err) => {
              if (isCancelled) return
              console.error('Camera start failed:', err)
              setCameraError(
                'Camera access was denied or is not supported. Please use Type code or grant camera permission.'
              )
            })
        } catch (err) {
          if (!isCancelled) {
            console.error('QR scanner setup error:', err)
            setCameraError('Unable to initialize camera scanner.')
          }
        }
      }, 50)

      return () => {
        isCancelled = true
        clearTimeout(timer)
        scanLockRef.current = false
        const scannerToStop = html5QrCode || qrScannerRef.current
        qrScannerRef.current = null
        stopScannerSafely(scannerToStop)
      }
    } else {
      scanLockRef.current = false
      const scannerToStop = qrScannerRef.current
      qrScannerRef.current = null
      stopScannerSafely(scannerToStop)
    }
  }, [activeTab, selectedEventId])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (scanCooldownTimerRef.current) {
        clearTimeout(scanCooldownTimerRef.current)
      }
      if (qrScannerRef.current && qrScannerRef.current.isScanning) {
        qrScannerRef.current.stop().catch(() => {})
        qrScannerRef.current = null
      }
    }
  }, [])

  const selectedEvent = events.find((e) => e.id === selectedEventId)
  const checkedInCount =
    selectedEvent?.counts?.checkedIn ??
    selectedEvent?.checkedInCount ??
    0
  const totalExpected =
    selectedEvent?.counts?.confirmed ??
    selectedEvent?.registeredCount ??
    selectedEvent?._count?.registrations ??
    selectedEvent?.capacity ??
    0
  const capacityTotal = totalExpected > 0 ? totalExpected : (selectedEvent?.capacity ?? 0)
  const remainingCount = Math.max(0, capacityTotal - checkedInCount)
  const progressPct =
    capacityTotal > 0 ? Math.min(100, Math.round((checkedInCount / capacityTotal) * 100)) : 0

  return (
    <PageShell title="Check-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Event Selector + Check-in Input */}
        <div className="lg:col-span-8 space-y-5">
          {/* Event Selector Card */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <label
              htmlFor="checkin-event-select"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2"
            >
              Event
            </label>
            {isEventsLoading ? (
              <div className="h-11 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
            ) : (
              <select
                id="checkin-event-select"
                value={selectedEventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value)
                  setCheckInResult(null)
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 px-3.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}, {formatManila(ev.startsAt || ev.startDate, 'MMM d, yyyy')}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Ticket Code / Camera Card */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
            {/* Segmented Mode Toggle */}
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-6">
              <button
                type="button"
                onClick={() => setActiveTab('manual')}
                className={clsx(
                  'px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer',
                  activeTab === 'manual'
                    ? 'bg-white dark:bg-slate-900 text-primary-600 dark:text-primary-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                <Keyboard className="w-4 h-4" />
                <span>Type code</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('camera')}
                className={clsx(
                  'px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer',
                  activeTab === 'camera'
                    ? 'bg-white dark:bg-slate-900 text-primary-600 dark:text-primary-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                <Camera className="w-4 h-4" />
                <span>Scan with camera</span>
              </button>
            </div>

            {/* Type Code Tab */}
            {activeTab === 'manual' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  processCheckIn(manualCode)
                }}
              >
                <label
                  htmlFor="ticket-code-input"
                  className="block text-base font-bold text-slate-900 dark:text-white mb-3"
                >
                  Ticket code
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <input
                      id="ticket-code-input"
                      type="text"
                      autoFocus
                      placeholder="TKT-9831A"
                      value={manualCode}
                      onChange={(e) => {
                        setManualCode(e.target.value.toUpperCase())
                        if (manualError) setManualError('')
                      }}
                      className={clsx(
                        'w-full rounded-xl border bg-white dark:bg-slate-800 px-4 py-3 text-base font-mono font-semibold uppercase tracking-wider text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2',
                        manualError || checkInResult?.type === 'error'
                          ? 'border-red-400 pr-10 focus:ring-red-500/20 focus:border-red-500'
                          : 'border-slate-200 dark:border-slate-700 focus:ring-primary-500/20 focus:border-primary-500'
                      )}
                    />
                    {(manualError || checkInResult?.type === 'error') && (
                      <AlertCircle className="w-5 h-5 text-red-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    )}
                  </div>
                  <Button
                    type="submit"
                    size="lg"
                    icon={Check}
                    isLoading={isSubmitting}
                    className="px-6 justify-center shrink-0"
                  >
                    Check in
                  </Button>
                </div>
                {manualError && (
                  <p className="text-xs font-medium text-red-600 dark:text-red-400 mt-2 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{manualError}</span>
                  </p>
                )}
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
                  Codes are not case sensitive. Press Enter to check in.
                </p>
              </form>
            )}

            {/* Camera Scan Tab */}
            {activeTab === 'camera' && (
              <div className="space-y-4 text-center">
                {cameraError ? (
                  <div className="p-6 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl text-red-700 dark:text-red-300 text-sm">
                    <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-2" />
                    <p className="font-semibold">{cameraError}</p>
                    <p className="text-xs mt-1 text-red-600 dark:text-red-400">
                      You can switch back to Type code to enter codes manually.
                    </p>
                  </div>
                ) : (
                  <div>
                    <div className="relative w-full max-w-xl mx-auto overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-black min-h-[380px] sm:min-h-[460px]">
                      <div
                        id="qr-reader-container"
                        className="w-full h-full min-h-[380px] sm:min-h-[460px]"
                      />
                      {capturedFrameUrl && (
                        <img
                          src={capturedFrameUrl}
                          alt="Captured QR frame"
                          className="absolute inset-0 w-full h-full object-cover z-10"
                        />
                      )}
                    </div>
                    <div className="mt-3 flex flex-col items-center gap-2">
                      {capturedFrameUrl || checkInResult ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          icon={Camera}
                          onClick={handleRetryScan}
                        >
                          Retry
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="md"
                          icon={Camera}
                          isLoading={isCapturing}
                          onClick={handleCaptureAndScan}
                        >
                          Capture &amp; Scan
                        </Button>
                      )}
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {capturedFrameUrl
                          ? 'Frame captured. Tap Retry to scan the next QR code.'
                          : 'Auto-scans automatically, or tap Capture & Scan to snapshot a frame.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Status Result Display */}
          {checkInResult && (
            <div>
              <StatusResult
                type={checkInResult.type}
                title={checkInResult.title}
                message={checkInResult.message}
                subtext={checkInResult.subtext}
                details={checkInResult.details}
              />
              <div className="flex items-center justify-center gap-4 mt-2">
                {checkInResult.ticketEventId && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEventId(checkInResult.ticketEventId)
                      setCheckInResult(null)
                      scanLockRef.current = false
                    }}
                    className="text-xs font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-400 underline cursor-pointer"
                  >
                    Switch to {checkInResult.ticketEventTitle}
                  </button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleRetryScan}
                >
                  Retry
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Checked in Counter + Recent Check-ins */}
        <div className="lg:col-span-4 space-y-5">
          {/* Checked in Progress Card */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Checked in
            </p>
            {isEventsLoading ? (
              <div className="animate-pulse space-y-3 mt-2">
                <div className="h-9 w-24 bg-slate-200/75 dark:bg-slate-800 rounded-lg" />
                <div className="w-full h-1.5 bg-slate-200/75 dark:bg-slate-800 rounded-full" />
                <div className="h-3.5 w-40 bg-slate-200/75 dark:bg-slate-800 rounded" />
              </div>
            ) : (
              <>
                <div className="flex items-baseline gap-1.5 mt-1.5 tabular-nums">
                  <span className="text-3xl font-bold text-slate-900 dark:text-white">
                    {checkedInCount}
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    of {capacityTotal}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-3">
                  <div
                    className="h-full bg-primary-600 rounded-full transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 tabular-nums">
                  {capacityTotal === 0
                    ? 'No attendees registered yet'
                    : remainingCount === 0
                    ? 'All attendees have arrived'
                    : `${remainingCount} ${remainingCount === 1 ? 'attendee' : 'attendees'} still to arrive`}
                </p>
              </>
            )}
          </div>

          {/* Recent Check-ins Card */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Recent check-ins
            </h3>

            {recentCheckIns.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  No check-ins yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-[240px] mx-auto leading-relaxed">
                  Attendees appear here as you check them in during this session.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-3">
                {recentCheckIns.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-400 flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          {item.name}
                        </p>
                        <p className="font-mono text-slate-400 text-[11px]">
                          {item.code}
                        </p>
                      </div>
                    </div>

                    <span className="text-slate-400 font-mono tabular-nums shrink-0">
                      {formatManila(item.time, 'h:mm:ss a')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PageShell>
  )
}

export default CheckIn
