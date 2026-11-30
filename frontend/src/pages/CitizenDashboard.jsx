import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Clock, FilePlus2, MapPin, Sparkles } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import api from '../api/client'
import Layout from '../components/Layout'
import { DashboardSkeleton } from '../components/LoadingState'
import { PriorityBadge, StatusBadge } from '../components/StatusBadge'

const PIE_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6']

export default function CitizenDashboard() {
  const [analytics, setAnalytics] = useState(null)
  const [recent, setRecent] = useState([])
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.allSettled([
      api.get('/complaints/analytics/').then((r) => setAnalytics(r.data)),
      api.get('/complaints/').then((r) => setRecent((r.data.results || r.data).slice(0, 6))),
      api.get('/notifications/').then((r) => setNotifications((r.data.results || r.data).slice(0, 5))),
    ]).finally(() => setLoading(false))
  }, [])

  const kpis = analytics?.kpis || { total: 0, pending: 0, resolved: 0, critical_open: 0 }

  return (
    <Layout
      title="Citizen Governance Dashboard"
      subtitle="Track your civic complaints, AI triage insights, and real-time resolution updates."
    >
      {loading ? (
        <DashboardSkeleton cards={4} />
      ) : (
      <div className="space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Submitted Complaints</span>
              <Sparkles className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">{kpis.total}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">In Progress / Open</span>
              <Clock className="h-4 w-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">{kpis.pending}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Resolved Issues</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-600 mt-2">{kpis.resolved}</p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Critical Open</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <p className="text-2xl font-bold text-rose-600 mt-2">{kpis.critical_open}</p>
          </div>
        </div>

        {/* Quick Actions Banner */}
        <div className="bg-gradient-to-r from-indigo-600 to-slate-900 rounded-2xl p-6 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Spot a civic issue in your neighborhood?</h2>
            <p className="text-xs sm:text-sm text-indigo-100 mt-1">
              Upload a photo and pin GPS coordinates. CivicMind AI routes it to the right department automatically.
            </p>
          </div>
          <div className="flex gap-2.5 shrink-0">
            <Link
              to="/citizen/submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-indigo-700 font-semibold text-xs hover:bg-indigo-50"
            >
              <FilePlus2 className="h-4 w-4" />
              Submit Complaint
            </Link>
            <Link
              to="/map"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-500/30 border border-indigo-300/30 text-white font-semibold text-xs hover:bg-indigo-500/40"
            >
              <MapPin className="h-4 w-4" />
              View Civic Map
            </Link>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Recent Complaints */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900">My Recent Complaints</h3>
              <Link to="/complaints" className="text-xs font-semibold text-indigo-600 hover:underline">
                View All &rarr;
              </Link>
            </div>
            {recent.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                No complaints submitted yet. Click &ldquo;Submit Complaint&rdquo; to report an issue.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recent.map((c) => (
                  <Link
                    key={c.id}
                    to={`/complaints/${c.id}`}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-indigo-600">{c.complaint_id}</span>
                        <span className="text-xs text-slate-500">{c.category_name}</span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">{c.title}</p>
                      <p className="text-xs text-slate-500 truncate">{c.address}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <PriorityBadge priority={c.priority} />
                      <StatusBadge status={c.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Right column: Category Chart + Notifications */}
          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
              <h3 className="font-bold text-slate-900 mb-3">Complaints by Category</h3>
              {analytics?.by_category?.length ? (
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.by_category}
                        dataKey="count"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius={38}
                        outerRadius={68}
                        paddingAngle={3}
                      >
                        {analytics.by_category.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-slate-500 py-8 text-center">No category data yet.</p>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-slate-900">Recent Notifications</h3>
                <Link to="/notifications" className="text-xs text-indigo-600 font-semibold hover:underline">
                  All
                </Link>
              </div>
              <div className="space-y-2.5">
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-2.5 rounded-lg border text-xs ${
                        n.is_read ? 'bg-slate-50 border-slate-200' : 'bg-indigo-50/70 border-indigo-200'
                      }`}
                    >
                      <p className="font-semibold text-slate-900">{n.title}</p>
                      <p className="text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      )}
    </Layout>
  )
}
