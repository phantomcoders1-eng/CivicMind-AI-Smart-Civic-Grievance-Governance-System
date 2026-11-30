import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import api from '../api/client'
import Layout from '../components/Layout'

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([])
  const [actionFilter, setActionFilter] = useState('')

  useEffect(() => {
    const params = actionFilter ? { action: actionFilter } : {}
    api.get('/audit-logs/', { params }).then((r) => setLogs(r.data.results || r.data)).catch(() => {})
  }, [actionFilter])

  return (
    <Layout
      title="Governance Audit Logs"
      subtitle="Immutable chronological log of authentication, complaint submissions, assignments, and AI retraining events."
    >
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            Showing {logs.length} audit events
          </div>
          <input
            type="text"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="Filter by action (e.g. COMPLAINT, LOGIN, AI)..."
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs w-72"
          />
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {log.actor_username || 'System'}{' '}
                    <span className="text-[10px] text-slate-400">({log.actor_role || 'SYS'})</span>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-indigo-700">{log.action}</td>
                  <td className="px-4 py-3">
                    {log.target_type} #{log.target_id}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-md truncate">
                    {JSON.stringify(log.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  )
}
