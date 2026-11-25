export const PRESET_LOCATIONS = [
  'All Locations',
  'Cebu City, PH',
  'IT Park Cebu',
  'Ayala Center Cebu',
  'Cebu Business Park',
  'Mandaue City',
  'Online'
]

/**
 * Normalizes a location query (e.g. "Cebu City, PH" -> "cebu")
 * and checks whether an event venue matches it.
 */
export function matchesLocation(venue = '', locationQuery = '') {
  const q = (locationQuery || '').trim().toLowerCase()
  if (!q || q === 'all' || q === 'all locations') return true

  const v = (venue || '').toLowerCase()
  if (v.includes(q)) return true

  const normalized = q
    .replace(/,\s*ph(ilippines)?$/i, '')
    .replace(/\s+city$/i, '')
    .trim()

  return normalized.length > 0 && v.includes(normalized)
}

/**
 * Combines preset locations with unique venues/areas from fetched events.
 */
export function buildLocationOptions(events = []) {
  const seen = new Set(PRESET_LOCATIONS.map((loc) => loc.toLowerCase()))
  const dynamic = []

  for (const ev of events) {
    const venue = ev?.venue?.trim()
    if (!venue) continue
    // Use the primary part before comma if present, plus full venue if distinct
    const shortArea = venue.split(',')[0].trim()
    if (shortArea && !seen.has(shortArea.toLowerCase())) {
      seen.add(shortArea.toLowerCase())
      dynamic.push(shortArea)
    }
  }

  return [...PRESET_LOCATIONS, ...dynamic]
}

/**
 * Attempts to detect the user's current city via browser Geolocation + Nominatim.
 */
export function detectCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
            { headers: { Accept: 'application/json' } }
          )
          if (!res.ok) throw new Error('Unable to resolve city name')
          const data = await res.json()
          const addr = data?.address || {}
          const city = addr.city || addr.town || addr.municipality || addr.county || addr.state
          const countryCode = addr.country_code ? addr.country_code.toUpperCase() : ''
          if (city) {
            resolve(countryCode ? `${city}, ${countryCode}` : city)
          } else {
            resolve('Cebu City, PH')
          }
        } catch {
          reject(new Error('Could not determine your city'))
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission denied'))
        } else {
          reject(new Error('Unable to detect your location'))
        }
      },
      { timeout: 8000, maximumAge: 300000 }
    )
  })
}
