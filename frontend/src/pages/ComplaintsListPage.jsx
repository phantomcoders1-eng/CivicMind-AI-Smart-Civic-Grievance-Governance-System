import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Filter, LocateFixed, Search } from 'lucide-react'
import api from '../api/client'
import Layout from '../components/Layout'
import { PriorityBadge, StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { distanceKm, formatDistance } from '../utils/geo'

const STATUS_OPTIONS = [
  'SUBMITTED',
  'AI_PROCESSING',
  'UNDER_REVIEW',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'REOPENED',
  'REJECTED',
]

export default function ComplaintsListPage() {
  const { user, userLocation, requestLocationAccess } = useAuth()
  const [complaints, setComplaints] = useState([])
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [priority, setPriority] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [scope, setScope] = useState('assigned')
  const [sortNearest, setSortNearest] = useState(false)
  const [loading, setLoading] = useState(true)

  const displayedComplaints = useMemo(() => {
    if (!sortNearest || !userLocation) return complaints
    return [...complaints].sort((a, b) => {
      const da = distanceKm(userLocation.latitude, userLocation.longitude, a.latitude, a.longitude) ?? Infinity
      const db = distanceKm(userLocation.latitude, userLocation.longitude, b.latitude, b.longitude) ?? Infinity
      return da - db
    })
  }, [complaints, sortNearest, userLocation])

  useEffect(() => {
    api.get('/categories/').then((r) => setCategories(r.data.results || r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = {}
    if (search) params.search = search
    if (category) params.category = category
    if (priority) params.priority = priority
    if (statusFilter) params.status = statusFilter
    if (user?.role === 'OFFICER') params.scope = scope

    api
      .get('/complaints/', { params })
      .then((r) => setComplaints(r.data.results || r.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [search, category, priority, statusFilter, scope, user?.role])

  return (
    <Layout
      title={
        user?.role === 'ADMIN'
          ? 'All Civic Complaints'
          : user?.role === 'OFFICER'
            ? 'Assigned & Department Grievances'
            : 'My Submitted Complaints'
      }
      subtitle="Filter by category, priority, status, or search by complaint ID and location."
    >
      <div className="space-y-5">
        {/* Filters Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, title, or address..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Filter className="h-4 w-4 text-slate-400 hidden sm:block" />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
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
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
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
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>

            {user?.role === 'OFFICER' && (
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold"
              >
                <option value="assigned">Assigned to Me</option>
                <option value="department">Entire Department</option>
              </select>
            )}

            <button
              type="button"
              onClick={async () => {
                if (!userLocation) {
                  const coords = await requestLocationAccess()
                  if (coords) setSortNearest(true)
                } else {
                  setSortNearest((v) => !v)
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                sortNearest && userLocation
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <LocateFixed className="h-3.5 w-3.5" />
              {sortNearest && userLocation ? 'Nearest First' : 'Sort by Nearest'}
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading complaints...</div>
          ) : complaints.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No complaints match your filters.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Complaint ID</th>
                    <th className="px-4 py-3 font-semibold">Title &amp; Location</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Priority</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Department / Officer</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedComplaints.map((c) => {
                    const distText = userLocation
                      ? formatDistance(
                          distanceKm(userLocation.latitude, userLocation.longitude, c.latitude, c.longitude),
                        )
                      : null
                    return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono font-bold text-indigo-700 whitespace-nowrap">
                        {c.complaint_id}
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="font-semibold text-slate-900 truncate">{c.title}</p>
                        <p className="text-slate-500 truncate mt-0.5">
                          {c.address}
                          {distText && (
                            <span className="ml-2 text-[10px] font-semibold text-emerald-700">
                              &bull; {distText}
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-slate-800 font-medium">{c.category_name || '—'}</span>
                        {c.ai_confidence > 0 && (
                          <span className="block text-[10px] text-indigo-600">
                            AI {(c.ai_confidence * 100).toFixed(0)}% conf
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <PriorityBadge priority={c.priority} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-slate-800 font-medium">{c.department_name || 'Unassigned'}</p>
                        <p className="text-slate-500 text-[11px]">{c.assigned_officer_name || 'Pending Officer'}</p>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <Link
                          to={`/complaints/${c.id}`}
                          className="inline-flex px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold"
                        >
                          View Details
                        </Link>
                      </td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}
