import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { LocateFixed, MapPin, RefreshCw } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

/**
 * Displays live GPS detection status and triggers auto-location detection if not yet requested.
 */
export default function LocationBanner({ label = 'Live Detected Location' }) {
  const { userLocation, locationStatus, requestLocationAccess } = useAuth()

  useEffect(() => {
    if (locationStatus === 'idle') {
      requestLocationAccess()
    }
  }, [locationStatus, requestLocationAccess])

  if (locationStatus === 'unsupported') return null

  return (
    <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
            locationStatus === 'granted' && userLocation
              ? 'bg-emerald-50 text-emerald-600'
              : locationStatus === 'denied'
                ? 'bg-amber-50 text-amber-600'
                : 'bg-indigo-50 text-indigo-600'
          }`}
        >
          <LocateFixed className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-900">{label}</span>
            {locationStatus === 'granted' && userLocation && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                Auto-Detected
              </span>
            )}
            {locationStatus === 'requesting' && (
              <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold">
                Detecting...
              </span>
            )}
            {locationStatus === 'denied' && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-[10px] font-bold">
                Permission Needed
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 truncate mt-0.5 font-mono">
            {locationStatus === 'granted' && userLocation
              ? `${userLocation.latitude}, ${userLocation.longitude}${
                  userLocation.accuracy ? ` (±${userLocation.accuracy}m)` : ''
                }`
              : locationStatus === 'requesting'
                ? 'Requesting browser GPS coordinates...'
                : 'Location access was not granted yet. Click Detect Location to enable proximity tracking.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={requestLocationAccess}
          disabled={locationStatus === 'requesting'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${locationStatus === 'requesting' ? 'animate-spin' : ''}`} />
          {userLocation ? 'Refresh GPS' : 'Detect Location'}
        </button>
        <Link
          to="/map"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold"
        >
          <MapPin className="h-3.5 w-3.5" />
          Open Map
        </Link>
      </div>
    </div>
  )
}
