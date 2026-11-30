import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Bot, Camera, Clock, Compass, LocateFixed, Sparkles } from 'lucide-react'
import api from '../api/client'
import CivicMap from '../components/CivicMap'
import Layout from '../components/Layout'
import { PriorityBadge } from '../components/StatusBadge'

function formatApiError(err, fallback) {
  if (err.response?.status === 401) {
    return 'Your session expired or is not authenticated. Please sign in again.'
  }
  if (err.response?.status === 413) {
    return 'Uploaded image is too large for the server. Please select a smaller photo.'
  }
  const data = err.response?.data
  if (!data) return err.message || fallback
  if (typeof data === 'string') return data.slice(0, 200)
  if (data.detail) return data.detail
  if (Array.isArray(data.non_field_errors) && data.non_field_errors.length) {
    return data.non_field_errors.join(' ')
  }
  const fieldMsgs = Object.entries(data)
    .map(([field, msgs]) => {
      const text = Array.isArray(msgs) ? msgs.join(', ') : String(msgs)
      return `${field.charAt(0).toUpperCase() + field.slice(1)}: ${text}`
    })
    .filter(Boolean)
  return fieldMsgs.length ? fieldMsgs.join(' | ') : fallback
}

async function compressImageIfNeeded(file) {
  if (!file || file.size <= 1.5 * 1024 * 1024) return file
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const maxDim = 1600
      let { width, height } = img
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height)
        width = Math.round(width * scale)
        height = Math.round(height * scale)
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(file)
          const safeName = file.name.replace(/\.[^.]+$/, '') + '.jpg'
          resolve(new File([blob], safeName, { type: 'image/jpeg' }))
        },
        'image/jpeg',
        0.82,
      )
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(file)
    }
    img.src = url
  })
}

export default function SubmitComplaintPage() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [address, setAddress] = useState('')
  const [landmark, setLandmark] = useState('')
  const [latitude, setLatitude] = useState(12.9716)
  const [longitude, setLongitude] = useState(77.5946)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [aiPreview, setAiPreview] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [timestampStr] = useState(() => new Date().toLocaleString())

  useEffect(() => {
    api.get('/categories/').then((r) => setCategories(r.data.results || r.data)).catch(() => {})
  }, [])

  const detectGPS = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Click the map to select location.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)))
        setLongitude(Number(pos.coords.longitude.toFixed(6)))
      },
      () => {
        setError('Unable to fetch GPS automatically. Click anywhere on the map to pin location.')
      },
    )
  }

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0]
    if (file) {
      const processed = await compressImageIfNeeded(file)
      setImageFile(processed)
      setImagePreview(URL.createObjectURL(processed))
    }
  }

  const runAIPreview = async () => {
    if (!title.trim() && !description.trim()) {
      setError('Enter a complaint title and description to run AI analysis.')
      return
    }
    setError('')
    setAnalyzing(true)
    try {
      const fd = new FormData()
      fd.append('title', title.trim())
      fd.append('description', description.trim())
      if (latitude !== '' && !Number.isNaN(Number(latitude))) fd.append('latitude', String(latitude))
      if (longitude !== '' && !Number.isNaN(Number(longitude))) fd.append('longitude', String(longitude))
      if (imageFile) fd.append('image', imageFile)
      const res = await api.post('/ai/analyze/', fd)
      setAiPreview(res.data)
      if (!categoryId && res.data.routing?.category_id) {
        setCategoryId(String(res.data.routing.category_id))
      }
    } catch (err) {
      setError(formatApiError(err, 'AI preview failed. You can still submit your complaint directly.'))
    } finally {
      setAnalyzing(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const cleanTitle = title.trim()
    const cleanDesc = description.trim()
    const cleanAddress = address.trim()
    const cleanLandmark = landmark.trim()
    const latNum = Number(latitude)
    const lonNum = Number(longitude)

    if (!cleanTitle || !cleanDesc || !cleanAddress) {
      setError('Please enter a non-empty Complaint Title, Detailed Description, and Street Address.')
      return
    }
    if (latitude === '' || longitude === '' || Number.isNaN(latNum) || Number.isNaN(lonNum)) {
      setError('Please select or enter valid GPS Latitude and Longitude coordinates.')
      return
    }

    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('title', cleanTitle)
      fd.append('description', cleanDesc)
      if (categoryId) fd.append('category', categoryId)
      fd.append('latitude', String(latNum))
      fd.append('longitude', String(lonNum))
      fd.append('address', cleanAddress)
      fd.append('landmark', cleanLandmark)
      if (imageFile) fd.append('image', imageFile)

      const res = await api.post('/complaints/', fd)
      navigate(`/complaints/${res.data.id}`)
    } catch (err) {
      setError(formatApiError(err, 'Failed to submit complaint. Check all required fields.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Layout
      title="Report a Civic Issue"
      subtitle="Submit detailed grievance data with GPS coordinates and photo evidence for AI-assisted routing."
    >
      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5"
        >
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-500 bg-slate-50 px-3.5 py-2 rounded-lg border border-slate-200">
            <span className="flex items-center gap-1.5 font-medium">
              <Clock className="h-3.5 w-3.5 text-indigo-600" />
              Auto Timestamp: {timestampStr}
            </span>
            <span className="font-mono text-indigo-700 font-semibold">Unique ID generated on submit</span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Complaint Title *</label>
            <input
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Deep pothole near Metro Pillar 48 causing traffic jam"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Detailed Description *</label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the severity, hazard to citizens, and how long this issue has persisted..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category (Optional — AI auto-classifies)
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="">Let CivicMind AI Auto-Classify</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Upload Photograph</label>
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
                <Camera className="h-4 w-4 text-indigo-600" />
                <span>{imageFile ? imageFile.name : 'Choose Photo (JPG/PNG)'}</span>
                <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
              </label>
            </div>
          </div>

          {imagePreview && (
            <div className="rounded-xl overflow-hidden border border-slate-200 max-h-52">
              <img src={imagePreview} alt="Complaint preview" className="w-full h-48 object-cover" />
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Street Address *</label>
              <input
                type="text"
                required
                maxLength={255}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. 100 Feet Road, Indiranagar"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nearby Landmark</label>
              <input
                type="text"
                maxLength={200}
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g. Opposite Metro Station Gate 2"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>

          {/* GPS Coordinates */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Compass className="h-3.5 w-3.5 text-indigo-600" />
                GPS Coordinates (Click map to pin or auto-detect)
              </label>
              <button
                type="button"
                onClick={detectGPS}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                <LocateFixed className="h-3.5 w-3.5 text-indigo-600" />
                Detect My GPS
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] text-slate-500">Latitude</span>
                <input
                  type="number"
                  step="any"
                  required
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <div>
                <span className="text-[11px] text-slate-500">Longitude</span>
                <input
                  type="number"
                  step="any"
                  required
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>

            <CivicMap
              pickerMode
              height="240px"
              selectedPosition={{ latitude, longitude }}
              onPickPosition={({ latitude: lat, longitude: lon }) => {
                setLatitude(lat)
                setLongitude(lon)
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={runAIPreview}
              disabled={analyzing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold cursor-pointer"
            >
              <Bot className="h-4 w-4" />
              {analyzing ? 'Running AI Engine...' : 'Run AI Intelligence Preview'}
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {submitting ? 'Submitting & Routing...' : 'Submit Civic Complaint'}
            </button>
          </div>
        </form>

        {/* Live AI Intelligence Panel */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-indigo-400" />
                <h2 className="font-bold text-base">CivicMind AI Triage Preview</h2>
              </div>
              {aiPreview && (
                <span className="text-[11px] font-mono text-indigo-300">
                  {aiPreview.processing_time_ms} ms
                </span>
              )}
            </div>

            {!aiPreview ? (
              <div className="text-xs text-slate-300 space-y-2 py-4">
                <p>
                  Enter your complaint details and click{' '}
                  <strong className="text-white">Run AI Intelligence Preview</strong> to inspect real-time ML
                  predictions before submitting:
                </p>
                <ul className="list-disc list-inside space-y-1 text-slate-400">
                  <li>TF-IDF + Logistic Regression Category Classification</li>
                  <li>Hybrid Severity &amp; Priority Score</li>
                  <li>Haversine GPS + NLP Duplicate Detection</li>
                  <li>Smart Department &amp; Least-Loaded Officer Routing</li>
                  <li>Image Quality &amp; Visual Scene Telemetry</li>
                </ul>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="bg-slate-800 rounded-xl p-3.5 border border-slate-700">
                  <p className="text-slate-400 uppercase text-[10px] font-bold">Predicted Category</p>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-sm font-bold text-white">
                      {aiPreview.classification.predicted_category}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold">
                      {(aiPreview.classification.confidence * 100).toFixed(1)}% confidence
                    </span>
                  </div>
                </div>

                <div className="bg-slate-800 rounded-xl p-3.5 border border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-slate-400 uppercase text-[10px] font-bold">Priority Prediction</p>
                    <PriorityBadge priority={aiPreview.priority.predicted_priority} />
                  </div>
                  <p className="text-slate-300">Urgency Score: {aiPreview.priority.priority_score}/100</p>
                  <ul className="space-y-1 text-[11px] text-slate-400">
                    {aiPreview.priority.reasons.map((r, i) => (
                      <li key={i}>&bull; {r}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-slate-800 rounded-xl p-3.5 border border-slate-700">
                  <p className="text-slate-400 uppercase text-[10px] font-bold">Duplicate Detection</p>
                  {aiPreview.duplicates.is_potential_duplicate ? (
                    <p className="text-amber-300 font-semibold mt-1">
                      Potential match found: {aiPreview.duplicates.best_match_complaint_id} (
                      {(aiPreview.duplicates.best_score * 100).toFixed(0)}% similarity)
                    </p>
                  ) : (
                    <p className="text-emerald-300 mt-1">No nearby duplicate grievances detected.</p>
                  )}
                </div>

                <div className="bg-slate-800 rounded-xl p-3.5 border border-slate-700">
                  <p className="text-slate-400 uppercase text-[10px] font-bold">Smart Department Routing</p>
                  <p className="text-white font-semibold mt-1">{aiPreview.routing.department_name}</p>
                  {aiPreview.routing.recommended_officer_name && (
                    <p className="text-slate-400 mt-0.5">
                      Recommended Officer: {aiPreview.routing.recommended_officer_name} (active load:{' '}
                      {aiPreview.routing.officer_active_workload})
                    </p>
                  )}
                </div>

                {aiPreview.image_analysis?.has_image && (
                  <div className="bg-slate-800 rounded-xl p-3.5 border border-slate-700">
                    <p className="text-slate-400 uppercase text-[10px] font-bold">Image Telemetry</p>
                    <p className="text-white mt-1">
                      {aiPreview.image_analysis.quality_status} ({aiPreview.image_analysis.resolution})
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {aiPreview.image_analysis.visual_tags?.map((tag) => (
                        <span key={tag} className="px-2 py-0.5 rounded bg-slate-700 text-slate-200 text-[10px]">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  )
}
