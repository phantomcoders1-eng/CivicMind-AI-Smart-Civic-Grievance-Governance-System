import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  Bot,
  Camera,
  CheckCircle2,
  MapPin,
  RotateCcw,
  ShieldAlert,
  Star,
  UserCheck,
  XCircle,
} from 'lucide-react'
import api from '../api/client'
import CivicMap from '../components/CivicMap'
import Layout from '../components/Layout'
import LivePhotoCapture from '../components/LivePhotoCapture'
import { PriorityBadge, StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { distanceKm, formatDistance } from '../utils/geo'

export default function ComplaintDetailPage() {
  const { id } = useParams()
  const { user, userLocation } = useAuth()
  const [complaint, setComplaint] = useState(null)
  const [departments, setDepartments] = useState([])
  const [officers, setOfficers] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // Officer update form
  const [rejectReason, setRejectReason] = useState('')
  const [showRejectBox, setShowRejectBox] = useState(false)
  const [nextStatus, setNextStatus] = useState('IN_PROGRESS')
  const [remarks, setRemarks] = useState('')
  const [afterImg, setAfterImg] = useState(null)

  // Admin assign form
  const [assignDept, setAssignDept] = useState('')
  const [assignOfficer, setAssignOfficer] = useState('')
  const [assignPriority, setAssignPriority] = useState('')
  const [assignCat, setAssignCat] = useState('')

  // Citizen feedback / reopen
  const [rating, setRating] = useState(5)
  const [fbComment, setFbComment] = useState('')
  const [reopenReason, setReopenReason] = useState('')

  const loadComplaint = useCallback(async () => {
    try {
      const res = await api.get(`/complaints/${id}/`)
      const c = res.data
      setComplaint(c)
      setAssignDept(c.department ? String(c.department) : '')
      setAssignOfficer(c.assigned_officer ? String(c.assigned_officer) : '')
      setAssignPriority(c.priority || 'MEDIUM')
      setAssignCat(c.category ? String(c.category) : '')
      setNextStatus(c.status === 'ASSIGNED' ? 'IN_PROGRESS' : 'RESOLVED')
    } catch {
      setError('Unable to load complaint details.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadComplaint()
    if (user?.role === 'ADMIN') {
      api.get('/accounts/departments/').then((r) => setDepartments(r.data.results || r.data)).catch(() => {})
      api.get('/accounts/users/officers/').then((r) => setOfficers(r.data.results || r.data)).catch(() => {})
      api.get('/categories/').then((r) => setCategories(r.data.results || r.data)).catch(() => {})
    }
  }, [loadComplaint, user?.role])

  const handleOfficerDecision = async (decision) => {
    setError('')
    setMessage('')
    try {
      await api.post(`/complaints/${id}/officer_decision/`, {
        decision,
        reason: decision === 'reject' ? rejectReason : 'Accepted assignment for field verification.',
      })
      setShowRejectBox(false)
      setRejectReason('')
      setMessage(`Assignment ${decision}ed successfully.`)
      await loadComplaint()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit decision.')
    }
  }

  const handleStatusUpdate = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      const fd = new FormData()
      fd.append('status', nextStatus)
      fd.append('remarks', remarks)
      if (afterImg) fd.append('after_image', afterImg)
      await api.post(`/complaints/${id}/update_status/`, fd)
      setRemarks('')
      setAfterImg(null)
      setMessage('Status and inspection log updated.')
      await loadComplaint()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update status.')
    }
  }

  const handleAdminAssign = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      await api.post(`/complaints/${id}/assign/`, {
        department: assignDept || null,
        assigned_officer: assignOfficer || null,
        priority: assignPriority,
        category: assignCat || null,
      })
      setMessage('Complaint assignment updated.')
      await loadComplaint()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to assign complaint.')
    }
  }

  const handleFeedback = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      await api.post(`/complaints/${id}/feedback/`, { rating, comment: fbComment })
      setMessage('Thank you! Your feedback has been recorded.')
      await loadComplaint()
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to submit feedback.')
    }
  }

  const handleReopen = async () => {
    setError('')
    setMessage('')
    try {
      await api.post(`/complaints/${id}/reopen/`, { reason: reopenReason })
      setReopenReason('')
      setMessage('Complaint reopened for further review.')
      await loadComplaint()
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to reopen complaint.')
    }
  }

  if (loading) {
    return (
      <Layout title="Complaint Details">
        <div className="p-10 text-center text-sm text-slate-500">Loading grievance record...</div>
      </Layout>
    )
  }

  if (!complaint) {
    return (
      <Layout title="Complaint Not Found">
        <div className="p-10 text-center text-sm text-rose-600">{error || 'Complaint not found.'}</div>
      </Layout>
    )
  }

  const ai = complaint.ai_analysis || {}

  return (
    <Layout
      title={`${complaint.complaint_id}: ${complaint.title}`}
      subtitle={`Submitted by ${complaint.citizen_name} on ${new Date(complaint.created_at).toLocaleString()}`}
    >
      <div className="space-y-6">
        {message && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {error}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left Main Details */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge status={complaint.status} />
                  <PriorityBadge priority={complaint.priority} />
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  Category: <strong className="text-slate-900">{complaint.category_name}</strong>
                </span>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {complaint.description}
              </p>

              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500 block">Address / Landmark</span>
                  <span className="font-semibold text-slate-900">
                    {complaint.address}
                    {complaint.landmark ? ` (${complaint.landmark})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Assigned Department &amp; Officer</span>
                  <span className="font-semibold text-slate-900">
                    {complaint.department_name || 'Pending'} &bull;{' '}
                    {complaint.assigned_officer_name || 'Unassigned'}
                  </span>
                </div>
              </div>

              {complaint.image && (
                <div className="pt-2">
                  <p className="text-xs font-semibold text-slate-600 mb-2 flex items-center gap-1.5">
                    <Camera className="h-3.5 w-3.5" /> Citizen Uploaded Evidence
                  </p>
                  <img
                    src={complaint.image}
                    alt="Citizen complaint evidence"
                    className="rounded-xl border border-slate-200 max-h-72 w-full object-cover"
                  />
                </div>
              )}
            </div>

            {/* Map Location */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-indigo-600" />
                  Geospatial Coordinates ({complaint.latitude}, {complaint.longitude})
                </h3>
                {userLocation && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                    {formatDistance(
                      distanceKm(
                        userLocation.latitude,
                        userLocation.longitude,
                        complaint.latitude,
                        complaint.longitude,
                      ),
                    )}
                  </span>
                )}
              </div>
              <CivicMap
                height="260px"
                center={[complaint.latitude, complaint.longitude]}
                zoom={15}
                markers={[complaint]}
              />
            </div>

            {/* Inspection Timeline */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <h3 className="font-bold text-slate-900">Inspection &amp; Resolution Timeline</h3>
              {complaint.inspections?.length ? (
                <div className="space-y-4">
                  {complaint.inspections.map((ins) => (
                    <div key={ins.id} className="border-l-2 border-indigo-200 pl-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{ins.officer_name}</span>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={ins.status_after} />
                          <span className="text-[11px] text-slate-400">
                            {new Date(ins.created_at).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700">{ins.remarks}</p>
                      {(ins.before_image || ins.after_image) && (
                        <div className="grid grid-cols-2 gap-3 pt-1">
                          {ins.before_image && (
                            <div>
                              <span className="text-[10px] font-bold uppercase text-slate-500">Before</span>
                              <img
                                src={ins.before_image}
                                alt="Before repair"
                                className="rounded-lg border border-slate-200 h-28 w-full object-cover mt-1"
                              />
                            </div>
                          )}
                          {ins.after_image && (
                            <div>
                              <span className="text-[10px] font-bold uppercase text-emerald-600">After</span>
                              <img
                                src={ins.after_image}
                                alt="After repair"
                                className="rounded-lg border border-slate-200 h-28 w-full object-cover mt-1"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No field inspection logs recorded yet.</p>
              )}
            </div>
          </div>

          {/* Right Sidebar: AI Insights & Role Controls */}
          <div className="lg:col-span-5 space-y-6">
            {/* AI Analysis Card */}
            <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Bot className="h-4 w-4 text-indigo-400" />
                  AI Intelligence Analysis
                </h3>
                {ai.processing_time_ms && (
                  <span className="text-[11px] font-mono text-indigo-300">{ai.processing_time_ms} ms</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
                  <span className="text-slate-400 block text-[10px] uppercase">AI Category</span>
                  <span className="font-bold text-white">{complaint.ai_predicted_category_name || '—'}</span>
                  <span className="block text-indigo-300 text-[11px]">
                    {(complaint.ai_confidence * 100).toFixed(1)}% confidence
                  </span>
                </div>
                <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
                  <span className="text-slate-400 block text-[10px] uppercase">AI Priority Score</span>
                  <span className="font-bold text-white">
                    {complaint.ai_predicted_priority} ({ai.priority?.priority_score || '—'}/100)
                  </span>
                  <span className="block text-slate-400 text-[11px]">
                    Duplicate score: {(complaint.duplicate_score * 100).toFixed(0)}%
                  </span>
                </div>
              </div>

              {complaint.duplicate_of_code && (
                <div className="p-2.5 rounded-lg bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs">
                  Potential duplicate of <strong>{complaint.duplicate_of_code}</strong>
                </div>
              )}

              {ai.priority?.reasons?.length > 0 && (
                <ul className="text-[11px] text-slate-300 space-y-1 pt-1">
                  {ai.priority.reasons.map((r, i) => (
                    <li key={i}>&bull; {r}</li>
                  ))}
                </ul>
              )}
            </div>

            {/* Officer Controls */}
            {user?.role === 'OFFICER' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                  Officer Action Console
                </h3>

                {complaint.assignment_accepted === null && (
                  <div className="space-y-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                    <p className="text-xs font-semibold text-amber-900">
                      Accept or reject this assignment before updating field status:
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleOfficerDecision('accept')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowRejectBox((v) => !v)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                    {showRejectBox && (
                      <div className="space-y-2 pt-2">
                        <textarea
                          rows={2}
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder="Mandatory reason for rejecting assignment..."
                          className="w-full p-2 rounded-lg border border-amber-300 text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleOfficerDecision('reject')}
                          className="w-full py-1.5 rounded-lg bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm Rejection
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleStatusUpdate} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Update Status</label>
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="RESOLVED">Resolved</option>
                      <option value="UNDER_REVIEW">Under Review</option>
                      <option value="REJECTED">Rejected</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Inspection Remarks *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Enter site inspection notes or resolution details..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Before Photo (From Complaint)
                      </label>
                      {complaint.image ? (
                        <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                          <img
                            src={complaint.image}
                            alt="Original complaint before photo"
                            className="w-full h-32 object-cover"
                          />
                          <p className="px-3 py-1.5 text-[11px] text-slate-600 bg-white border-t border-slate-200">
                            Automatically linked from citizen&apos;s complaint photo
                          </p>
                        </div>
                      ) : (
                        <div className="px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                          No photo was submitted with the original complaint.
                        </div>
                      )}
                    </div>

                    <LivePhotoCapture
                      label="After Photo (Live Capture)"
                      buttonLabel="Capture After Photo Live"
                      retakeLabel="Retake After Photo"
                      captureFilenamePrefix="officer_after"
                      file={afterImg}
                      onChange={setAfterImg}
                      compact
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save Inspection &amp; Update Status
                  </button>
                </form>
              </div>
            )}

            {/* Admin Assignment Controls */}
            {user?.role === 'ADMIN' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-indigo-600" />
                  Admin Routing &amp; Override
                </h3>
                <form onSubmit={handleAdminAssign} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Department</label>
                    <select
                      value={assignDept}
                      onChange={(e) => setAssignDept(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="">Select Department</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Assign Officer</label>
                    <select
                      value={assignOfficer}
                      onChange={(e) => setAssignOfficer(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="">Unassigned</option>
                      {officers
                        .filter((o) => !assignDept || String(o.department) === assignDept)
                        .map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.full_name} ({o.department_name || 'No Dept'})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Category</label>
                      <select
                        value={assignCat}
                        onChange={(e) => setAssignCat(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Priority</label>
                      <select
                        value={assignPriority}
                        onChange={(e) => setAssignPriority(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                        <option value="CRITICAL">Critical</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                  >
                    Apply Assignment &amp; Notify
                  </button>
                </form>
              </div>
            )}

            {/* Citizen Feedback / Reopen */}
            {user?.role === 'CITIZEN' && complaint.status === 'RESOLVED' && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-500" />
                  Citizen Resolution Feedback
                </h3>
                {complaint.feedback ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                    <p className="font-bold text-emerald-900">
                      Rated {complaint.feedback.rating} / 5 Stars
                    </p>
                    {complaint.feedback.comment && (
                      <p className="text-emerald-800 mt-1">{complaint.feedback.comment}</p>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleFeedback} className="space-y-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Satisfaction Rating</label>
                      <div className="flex gap-2">
                        {[1, 2, 3, 4, 5].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setRating(num)}
                            className={`px-3 py-1.5 rounded-lg border font-bold cursor-pointer ${
                              rating === num
                                ? 'bg-amber-500 text-white border-amber-500'
                                : 'bg-white text-slate-600 border-slate-300'
                            }`}
                          >
                            {num} ★
                          </button>
                        ))}
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={fbComment}
                      onChange={(e) => setFbComment(e.target.value)}
                      placeholder="Share your feedback on resolution quality..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <button
                      type="submit"
                      className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
                    >
                      Submit Feedback
                    </button>
                  </form>
                )}

                <div className="pt-3 border-t border-slate-200 space-y-2 text-xs">
                  <p className="font-semibold text-slate-700">Issue not fully resolved?</p>
                  <input
                    type="text"
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    placeholder="Reason for reopening..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                  <button
                    type="button"
                    onClick={handleReopen}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-orange-300 text-orange-700 hover:bg-orange-50 font-semibold cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reopen Complaint
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  )
}
