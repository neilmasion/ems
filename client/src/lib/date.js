import { format, parseISO, isValid } from 'date-fns'

const TIMEZONE = 'Asia/Manila'

/**
 * Format a date string or Date object in Asia/Manila timezone
 */
export function formatManila(dateInput, formatStr = 'MMM d, yyyy h:mm a') {
  if (!dateInput) return '—'
  
  try {
    const date = typeof dateInput === 'string' ? parseISO(dateInput) : dateInput
    if (!isValid(date)) return '—'

    // Format using Intl to ensure Asia/Manila timezone representation
    const formatter = new Intl.DateTimeFormat('en-PH', {
      timeZone: TIMEZONE,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })

    if (formatStr === 'MMM d, yyyy') {
      return new Intl.DateTimeFormat('en-PH', {
        timeZone: TIMEZONE,
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }).format(date)
    }

    if (formatStr === 'h:mm a') {
      return new Intl.DateTimeFormat('en-PH', {
        timeZone: TIMEZONE,
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }).format(date)
    }

    return formatter.format(date)
  } catch {
    return '—'
  }
}

/**
 * Format a date range in Asia/Manila timezone
 */
export function formatManilaRange(startDateInput, endDateInput) {
  if (!startDateInput) return '—'
  const startFormatted = formatManila(startDateInput)
  if (!endDateInput) return startFormatted

  const startTime = formatManila(startDateInput, 'h:mm a')
  const endTime = formatManila(endDateInput, 'h:mm a')
  const startDateOnly = formatManila(startDateInput, 'MMM d, yyyy')
  const endDateOnly = formatManila(endDateInput, 'MMM d, yyyy')

  if (startDateOnly === endDateOnly) {
    return `${startDateOnly} · ${startTime} - ${endTime}`
  }

  return `${startFormatted} – ${formatManila(endDateInput)}`
}

/**
 * Format relative time or standard formatted date
 */
export function formatRelativeOrDate(dateInput) {
  if (!dateInput) return '—'
  return formatManila(dateInput, 'MMM d, yyyy h:mm a')
}
