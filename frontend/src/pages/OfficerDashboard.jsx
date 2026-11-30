import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ClipboardCheck, Clock, ShieldAlert } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api from '../api/client'
import Layout from '../components/Layout'
import { DashboardSkeleton } from '../components/LoadingState'
import LocationBanner from '../components/LocationBanner'
import { PriorityBadge, StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { distanceKm, formatDistance } from '../utils/geo'

export default function OfficerDashboard() {
  const { userLocation } = useAuth()
  const [analytics, setAnalytics] = useState(null)
  const [assigned, setAssigned] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.allSettled([
      api.get('/complaints/analytics/?scope=department').then((r) => setAnalytics(r.data)),
      api.get('/complaints/').then((r) => setAssigned((r.data.results || r.data).slice(0, 8))),
    ]).finally(() => setLoading(false))
  }, [])

  const kpis = analytics?.kpis || { total: 0, pending: 0, resolved: 0, critical_open: 0, resolution_rate: 0 }

  return (
    <Layout
      title="Government Officer Workspace"
      subtitle="Inspect assigned grievances, manage field status, and track department SLA performance."
    >
      {loading ? (
        <DashboardSkeleton cards={4} />
      ) : (
      <div className="space-y-6">
        <LocationBanner label="Officer Field GPS Location" />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Dept Complaints</span>
              <ClipboardCheck className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">{kpis.total}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Pending Action</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold text-amber-600 mt-2">{kpis.pending}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Resolved Rate</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-600 mt-2">{kpis.resolution_rate}%</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Critical Open</span>
              <ShieldAlert className="h-4 w-4 text-rose-600" />
            </div>
            <p className="text-2xl font-bold text-rose-600 mt-2">{kpis.critical_open}</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900">My Assigned Queue</h3>
              <Link to="/complaints" className="text-xs font-semibold text-indigo-600 hover:underline">
                Manage All &rarr;
              </Link>
            </div>
            {assigned.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No complaints currently assigned to you.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {assigned.map((c) => {
                  const distText = userLocation
                    ? formatDistance(
                        distanceKm(userLocation.latitude, userLocation.longitude, c.latitude, c.longitude),
                      )
                    : null
                  return (
                    <Link
                      key={c.id}
                      to={`/complaints/${c.id}`}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-indigo-700">{c.complaint_id}</span>
                          {distText && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
                              {distText}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-slate-900 truncate">{c.title}</p>
                        <p className="text-xs text-slate-500 truncate">{c.address}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <PriorityBadge priority={c.priority} />
                        <StatusBadge status={c.status} />
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 mb-4">Department Performance Comparison</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics?.department_performance || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
      )}
    </Layout>
  )
}
