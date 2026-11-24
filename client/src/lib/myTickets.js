const STORAGE_KEY = 'ems_my_tickets'

function readMap() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function writeMap(map) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function getSavedTicket(eventId) {
  if (!eventId) return null
  const map = readMap()
  const entry = map[eventId]
  if (!entry || entry.status === 'cancelled') return null
  return entry
}

export function saveTicket(eventId, ticketData) {
  if (!eventId || !ticketData?.ticketCode) return
  const map = readMap()
  map[eventId] = {
    ticketCode: ticketData.ticketCode,
    email: ticketData.email || '',
    status: ticketData.status || 'confirmed',
    waitlistPosition: ticketData.waitlistPosition || null
  }
  writeMap(map)
}

export function removeSavedTicket(eventId) {
  if (!eventId) return
  const map = readMap()
  delete map[eventId]
  writeMap(map)
}
