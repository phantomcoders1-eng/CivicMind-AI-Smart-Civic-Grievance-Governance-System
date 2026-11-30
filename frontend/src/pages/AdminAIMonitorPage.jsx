import { useEffect, useState } from 'react'
import { Bot, CheckCircle2, Copy, RefreshCw, Sparkles } from 'lucide-react'
import api from '../api/client'
import Layout from '../components/Layout'
import { PriorityBadge } from '../components/StatusBadge'

export default function AdminAIMonitorPage() {
  const [data, setData] = useState(null)
  const [retraining, setRetraining] = useState(false)
  const [banner, setBanner] = useState('')

  const loadMetrics = () => {
    api.get('/ai/metrics/').then((r) => setData(r.data)).catch(() => {})
  }

  useEffect(() => {
    loadMetrics()
  }, [])

  const handleRetrain = async () => {
    setRetraining(true)
    setBanner('')
    try {
      const res = await api.post('/ai/retrain/')
      setBanner(
        `Retrained ${res.data.version}: Validation accuracy ${(res.data.accuracy * 100).toFixed(1)}% across ${res.data.sample_count} samples.`,
      )
      loadMetrics()
    } finally {
      setRetraining(false)
    }
  }

  const latest = data?.latest_model || {}
  const tel = data?.telemetry || {}

  return (
    <Layout
      title="AI Intelligence Engine Monitor"
      subtitle="Inspect TF-IDF + Logistic Regression classification accuracy, duplicate detection, and retrain on live verified complaints."
    >
      <div className="space-y-6">
        {banner && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            {banner}
          </div>
        )}

        <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-indigo-400" />
              <span className="font-bold text-base">
                {latest.model_name || 'TFIDF_LogReg_Classifier'} (v{latest.version || '1.0.0'})
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Trained on {latest.sample_count || 0} samples across {latest.categories_count || 8} civic categories.
            </p>
          </div>
          <button
            onClick={handleRetrain}
            disabled={retraining}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${retraining ? 'animate-spin' : ''}`} />
            {retraining ? 'Retraining Model...' : 'Retrain Classifier on Live Data'}
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              Model Accuracy <Sparkles className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {latest.accuracy ? `${(latest.accuracy * 100).toFixed(1)}%` : '—'}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              AI-Human Agreement <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-600 mt-2">
              {tel.category_agreement_rate != null ? `${(tel.category_agreement_rate * 100).toFixed(1)}%` : '—'}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              Avg Confidence <Bot className="h-4 w-4 text-sky-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              {tel.average_confidence != null ? `${(tel.average_confidence * 100).toFixed(1)}%` : '—'}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              Duplicates Flagged <Copy className="h-4 w-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold text-amber-600 mt-2">{tel.duplicates_flagged || 0}</p>
          </div>
        </div>

        {/* Recent AI Recommendations */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="font-bold text-slate-900 text-sm">Recent AI Predictions &amp; Routing</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Complaint ID</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">AI Predicted Category</th>
                  <th className="px-4 py-3">Confidence</th>
                  <th className="px-4 py-3">AI Priority</th>
                  <th className="px-4 py-3">Routed Department</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.recent_predictions || []).map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-indigo-700">{row.complaint_id}</td>
                    <td className="px-4 py-3 font-medium text-slate-900 max-w-xs truncate">{row.title}</td>
                    <td className="px-4 py-3">{row.ai_predicted_category__name || '—'}</td>
                    <td className="px-4 py-3 font-semibold text-indigo-700">
                      {(row.ai_confidence * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={row.ai_predicted_priority} />
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.department__name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  )
}
