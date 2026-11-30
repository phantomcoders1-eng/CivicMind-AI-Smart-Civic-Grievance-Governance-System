import { useEffect, useState } from 'react'
import { Loader2, Server } from 'lucide-react'

export function useSlowBackend() {
  const [slow, setSlow] = useState(false)

  useEffect(() => {
    const handler = (e) => setSlow(Boolean(e.detail?.slow))
    window.addEventListener('civicmind:slow-request', handler)
    return () => window.removeEventListener('civicmind:slow-request', handler)
  }, [])

  return slow
}

export function BackendWakeBanner({ compact = false }) {
  const slow = useSlowBackend()
  if (!slow) return null

  return (
    <div
      className={`flex items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 ${
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-xs sm:text-sm mb-4 shadow-xs'
      }`}
    >
      <Loader2 className="h-4 w-4 animate-spin text-indigo-600 shrink-0" />
      <div className="flex-1">
        <span className="font-semibold">Waking up CivicMind AI backend...</span>{' '}
        <span className="text-indigo-700/90">
          First request after idle can take a few seconds. Thank you for your patience.
        </span>
      </div>
      <Server className="h-4 w-4 text-indigo-400 hidden sm:block shrink-0" />
    </div>
  )
}

const GRID_COLS = {
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
}

export function DashboardSkeleton({ cards = 4 }) {
  return (
    <div className="space-y-6 animate-pulse">
      <div className={`grid grid-cols-2 ${GRID_COLS[cards] || 'lg:grid-cols-4'} gap-4`}>
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="h-7 w-14 bg-slate-200 rounded" />
          </div>
        ))}
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 h-64 flex flex-col justify-between">
          <div className="h-4 w-40 bg-slate-200 rounded" />
          <div className="space-y-2.5">
            <div className="h-3 bg-slate-100 rounded w-full" />
            <div className="h-3 bg-slate-100 rounded w-5/6" />
            <div className="h-3 bg-slate-100 rounded w-4/6" />
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 h-64 flex flex-col justify-between">
          <div className="h-4 w-40 bg-slate-200 rounded" />
          <div className="space-y-2.5">
            <div className="h-3 bg-slate-100 rounded w-full" />
            <div className="h-3 bg-slate-100 rounded w-3/4" />
            <div className="h-3 bg-slate-100 rounded w-2/3" />
          </div>
        </div>
      </div>
    </div>
  )
}
