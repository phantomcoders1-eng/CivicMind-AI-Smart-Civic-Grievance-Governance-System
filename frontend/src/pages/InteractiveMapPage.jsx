import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Sparkles } from 'lucide-react'
import api from '../api/client'
import CivicMap from '../components/CivicMap'
import Layout from '../components/Layout'
import { BackendWakeBanner } from '../components/LoadingState'
import { useAuth } from '../context/AuthContext'

export default function InteractiveMapPage() {
  const { user, userLocation } = useAuth()
  const [markers, setMarkers] = useState([])
  const [categories, setCategories] = useState([])
  const [category, setCategory] = useState('')
  const [priority, setPriority] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loadingMap, setLoadingMap] = useState(true)

  useEffect(() => {
    api.get('/categories/').then((r) => setCategories(r.data.results || r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    setLoadingMap(true)
    const params = {}
    if (category) params.category = category
    if (priority) params.priority = priority
    if (statusFilter) params.status = statusFilter
    api
      .get('/complaints/map/', { params })
      .then((r) => setMarkers(r.data))
      .catch(() => {})
      .finally(() => setLoadingMap(false))
  }, [category, priority, statusFilter])

  const content = (
    <div className="space-y-4">
      {!user && <BackendWakeBanner compact />}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <MapPin className="h-4 w-4 text-indigo-600" />
          {loadingMap ? 'Loading map markers...' : `Showing ${markers.length} geolocated civic complaint(s)`}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            <option value="">All Priorities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
          </select>
        </div>
      </div>

      <CivicMap
        markers={markers}
        center={userLocation ? [userLocation.latitude, userLocation.longitude] : [26.4499, 80.3319]}
        height="560px"
        zoom={12}
      />

      <div className="flex flex-wrap gap-4 text-xs text-slate-600 bg-white rounded-xl border border-slate-200 px-4 py-3">
        <span className="font-semibold text-slate-800">Priority Marker Legend:</span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-red-600 inline-block" /> Critical
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-orange-600 inline-block" /> High
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-amber-600 inline-block" /> Medium
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-blue-600 inline-block" /> Low
        </span>
      </div>
    </div>
  )

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-bold text-slate-900">
            <Sparkles className="h-5 w-5 text-indigo-600" />
            CivicMind AI Live Map
          </Link>
          <Link
            to="/login"
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
          >
            Sign In
          </Link>
        </header>
        <div className="max-w-7xl mx-auto p-6">{content}</div>
      </div>
    )
  }

  return (
    <Layout
      title="Geospatial Civic Grievance Map"
      subtitle="Interactive OpenStreetMap visualization of citywide civic complaints and priority hotspots."
    >
      {content}
    </Layout>
  )
}
