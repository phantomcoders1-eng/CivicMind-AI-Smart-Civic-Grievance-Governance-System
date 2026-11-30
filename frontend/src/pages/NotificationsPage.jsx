import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import api from '../api/client'
import Layout from '../components/Layout'

export default function NotificationsPage() {
  const [items, setItems] = useState([])

  const load = () => {
    api.get('/notifications/').then((r) => setItems(r.data.results || r.data)).catch(() => {})
  }

  useEffect(() => {
    load()
  }, [])

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/mark_read/`)
    load()
  }

  const markAllRead = async () => {
    await api.post('/notifications/mark_all_read/')
    load()
  }

  return (
    <Layout title="Notifications Center" subtitle="Real-time updates on complaints, assignments, and resolutions.">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-600">{items.length} notification(s)</span>
          <button
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <CheckCheck className="h-4 w-4 text-emerald-600" />
            Mark All Read
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 shadow-xs">
          {items.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">You have no notifications yet.</div>
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  n.is_read ? 'bg-white' : 'bg-indigo-50/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-lg ${
                      n.is_read ? 'bg-slate-100 text-slate-500' : 'bg-indigo-100 text-indigo-700'
                    }`}
                  >
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {n.complaint && (
                    <Link
                      to={`/complaints/${n.complaint}`}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
                    >
                      Open {n.complaint_code}
                    </Link>
                  )}
                  {!n.is_read && (
                    <button
                      onClick={() => markRead(n.id)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  )
}
