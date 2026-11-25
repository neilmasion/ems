import React, { useState, useRef, useEffect, useMemo } from 'react'
import { MapPin, LocateFixed, Check, X, ChevronDown, Loader2 } from 'lucide-react'
import clsx from 'clsx'
import { buildLocationOptions, detectCurrentLocation } from '../../lib/location'

export const LocationPicker = ({
  value,
  onChange,
  events = [],
  placeholder = 'Cebu City, PH',
  variant = 'pill', // 'pill' (Welcome search bar) | 'toolbar' (EventList filter)
  align = 'right'
}) => {
  const [open, setOpen] = useState(false)
  const [filterText, setFilterText] = useState('')
  const [detecting, setDetecting] = useState(false)
  const [geoError, setGeoError] = useState('')
  const containerRef = useRef(null)
  const inputRef = useRef(null)

  const options = useMemo(() => buildLocationOptions(events), [events])

  const filteredOptions = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    if (!q) return options
    return options.filter((opt) => opt.toLowerCase().includes(q))
  }, [options, filterText])

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  useEffect(() => {
    if (open) {
      setGeoError('')
      setTimeout(() => inputRef.current?.focus(), 0)
    } else {
      setFilterText('')
    }
  }, [open])

  const selectLocation = (loc) => {
    onChange(loc === 'All Locations' ? '' : loc)
    setOpen(false)
  }

  const handleUseCurrentLocation = async () => {
    setDetecting(true)
    setGeoError('')
    try {
      const detected = await detectCurrentLocation()
      onChange(detected)
      setOpen(false)
    } catch (err) {
      setGeoError(err.message || 'Location unavailable')
    } finally {
      setDetecting(false)
    }
  }

  const handleCustomSubmit = (e) => {
    e.preventDefault()
    e.stopPropagation()
    const trimmed = filterText.trim()
    if (trimmed) {
      onChange(trimmed)
      setOpen(false)
    }
  }

  const displayLabel = value?.trim() ? value : variant === 'toolbar' ? 'All Locations' : placeholder

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={clsx(
          'flex items-center gap-1.5 transition-colors cursor-pointer select-none',
          variant === 'pill'
            ? 'px-3 py-1.5 rounded-full text-sm text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
            : 'px-3 py-2 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:border-primary-400 shadow-xs'
        )}
      >
        <MapPin className="w-3.5 h-3.5 shrink-0" />
        <span className="max-w-[135px] truncate">{displayLabel}</span>
        {value && variant === 'toolbar' ? (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear location filter"
            onClick={(e) => {
              e.stopPropagation()
              onChange('')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation()
                onChange('')
              }
            }}
            className="ml-0.5 p-0.5 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-700"
          >
            <X className="w-3 h-3" />
          </span>
        ) : (
          <ChevronDown className={clsx('w-3.5 h-3.5 text-slate-400 transition-transform', open && 'rotate-180')} />
        )}
      </button>

      {open && (
        <div
          className={clsx(
            'absolute top-full mt-2 w-64 bg-white rounded-2xl border border-slate-200 shadow-xl z-50 overflow-hidden',
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {/* Search / custom location input */}
          <div className="p-2.5 border-b border-slate-100">
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 focus-within:border-primary-400 focus-within:bg-white transition-colors">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCustomSubmit(e)
                }}
                placeholder="Type city or venue..."
                className="w-full text-xs text-slate-800 placeholder-slate-400 bg-transparent focus:outline-none"
              />
              {filterText && (
                <button
                  type="button"
                  onClick={() => setFilterText('')}
                  className="text-slate-400 hover:text-slate-600"
                  aria-label="Clear input"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Geolocation trigger */}
          <div className="p-1.5 border-b border-slate-100">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={detecting}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-primary-600 hover:bg-primary-50 transition-colors cursor-pointer disabled:opacity-60"
            >
              {detecting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{detecting ? 'Detecting location...' : 'Use my current location'}</span>
            </button>
            {geoError && (
              <p className="px-2.5 pb-1 text-[11px] text-red-600">{geoError}</p>
            )}
          </div>

          {/* Location options list */}
          <ul role="listbox" className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
            {filterText.trim() &&
              !options.some((o) => o.toLowerCase() === filterText.trim().toLowerCase()) && (
                <li>
                  <button
                    type="button"
                    onClick={() => selectLocation(filterText.trim())}
                    className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs text-left text-primary-700 bg-primary-50/70 hover:bg-primary-50 font-medium cursor-pointer"
                  >
                    <span className="truncate">Search "{filterText.trim()}"</span>
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </li>
              )}

            {filteredOptions.map((loc) => {
              const isSelected =
                (loc === 'All Locations' && !value) ||
                (value && value.toLowerCase() === loc.toLowerCase())

              return (
                <li key={loc}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => selectLocation(loc)}
                    className={clsx(
                      'w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs text-left transition-colors cursor-pointer',
                      isSelected
                        ? 'bg-primary-50 text-primary-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    )}
                  >
                    <span className="truncate">{loc}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-primary-600 shrink-0" />}
                  </button>
                </li>
              )
            })}

            {filteredOptions.length === 0 && !filterText.trim() && (
              <li className="px-2.5 py-3 text-xs text-slate-400 text-center">
                No matching locations
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

export default LocationPicker
