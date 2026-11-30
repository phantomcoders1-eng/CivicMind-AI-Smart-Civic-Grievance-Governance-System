import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Bot,
  Camera,
  Clock,
  Compass,
  LocateFixed,
  RefreshCw,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react'
import api from '../api/client'
import CivicMap from '../components/CivicMap'
import Layout from '../components/Layout'
import { PriorityBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'

function formatApiError(err, fallback) {
  if (err.response?.status === 401) {
    return 'Your session expired or is not authenticated. Please sign in again.'
  }
  if (err.response?.status === 413) {
    return 'Captured image is too large for the server. Please retake the photo.'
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

export default function SubmitComplaintPage() {
  const navigate = useNavigate()
  const { userLocation, locationStatus, requestLocationAccess } = useAuth()
  const [categories, setCategories] = useState([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [address, setAddress] = useState('')
  const [landmark, setLandmark] = useState('')
  const [latitude, setLatitude] = useState(() => userLocation?.latitude ?? 12.9716)
  const [longitude, setLongitude] = useState(() => userLocation?.longitude ?? 77.5946)
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraStarting, setCameraStarting] = useState(false)
  const [cameraReady, setCameraReady] = useState(false)
  const [facingMode, setFacingMode] = useState('environment')
  const [cameraError, setCameraError] = useState('')
  const [aiPreview, setAiPreview] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [timestampStr] = useState(() => new Date().toLocaleString())

  const hasManualCoordsRef = useRef(false)
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const previewUrlRef = useRef(null)

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraReady(false)
  }, [])

  useEffect(() => {
    api.get('/categories/').then((r) => setCategories(r.data.results || r.data)).catch(() => {})
  }, [])

  useEffect(() => {
    if (userLocation && !hasManualCoordsRef.current) {
      setLatitude(userLocation.latitude)
      setLongitude(userLocation.longitude)
    }
  }, [userLocation])

  useEffect(() => {
    return () => {
      stopCameraStream()
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current)
      }
    }
  }, [stopCameraStream])

  const startCamera = useCallback(
    async (mode = facingMode) => {
      setCameraError('')
      setError('')
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Live camera is not supported in this browser or requires localhost/HTTPS.')
        return
      }

      stopCameraStream()
      setCameraOpen(true)
      setCameraStarting(true)

      try {
        let stream
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          })
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        }

        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setCameraReady(true)
      } catch (err) {
        stopCameraStream()
        setCameraOpen(false)
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setCameraError('Camera permission denied. Please allow camera access in your browser settings.')
        } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
          setCameraError('No camera device detected on this system.')
        } else {
          setCameraError('Unable to access live camera. Check camera permissions and ensure no other app is using it.')
        }
      } finally {
        setCameraStarting(false)
      }
    },
    [facingMode, stopCameraStream],
  )

  useEffect(() => {
    if (cameraOpen && streamRef.current && videoRef.current && !videoRef.current.srcObject) {
      videoRef.current.srcObject = streamRef.current
      videoRef.current.play().catch(() => {})
    }
  }, [cameraOpen])

  const closeCamera = () => {
    stopCameraStream()
    setCameraOpen(false)
  }

  const switchCamera = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment'
    setFacingMode(nextMode)
    startCamera(nextMode)
  }

  const capturePhoto = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera feed is still initializing. Please wait a moment and try again.')
      return
    }

    const maxDim = 1600
    let width = video.videoWidth
    let height = video.videoHeight
    if (width > maxDim || height > maxDim) {
      const scale = Math.min(maxDim / width, maxDim / height)
      width = Math.round(width * scale)
      height = Math.round(height * scale)
    }

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, width, height)

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError('Failed to capture photo frame. Please try again.')
          return
        }
        const capturedFile = new File([blob], `civic_live_${Date.now()}.jpg`, {
          type: 'image/jpeg',
        })
        if (previewUrlRef.current) {
          URL.revokeObjectURL(previewUrlRef.current)
        }
        const previewUrl = URL.createObjectURL(capturedFile)
        previewUrlRef.current = previewUrl
        setImageFile(capturedFile)
        setImagePreview(previewUrl)
        setCameraError('')
        closeCamera()
      },
      'image/jpeg',
      0.85,
    )
  }

  const clearCapturedPhoto = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setImageFile(null)
    setImagePreview(null)
  }

  const detectGPS = async () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser. Click the map to select location.')
      return
    }
    setError('')
    hasManualCoordsRef.current = false
    const coords = await requestLocationAccess()
    if (coords) {
      setLatitude(coords.latitude)
      setLongitude(coords.longitude)
    } else {
      setError('Unable to fetch GPS automatically. Click anywhere on the map to pin location.')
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
      subtitle="Submit detailed grievance data with live-captured photo evidence and GPS coordinates for AI-assisted routing."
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Live Photo Capture</label>
              {!cameraOpen ? (
                <button
                  type="button"
                  onClick={() => startCamera()}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/60 hover:bg-indigo-100/70 text-xs font-semibold text-indigo-700 cursor-pointer transition-colors"
                >
                  <Camera className="h-4 w-4 text-indigo-600" />
                  <span>{imageFile ? 'Retake Live Photo' : 'Open Live Camera'}</span>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700">
                  <span className="flex items-center gap-1.5">
                    <Video className="h-4 w-4" />
                    {cameraStarting ? 'Starting camera...' : 'Live Camera Active'}
                  </span>
                  <button
                    type="button"
                    onClick={closeCamera}
                    className="text-slate-600 hover:text-rose-600 cursor-pointer"
                    title="Close camera"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {cameraError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}

          {cameraOpen && (
            <div className="rounded-xl overflow-hidden border border-slate-300 bg-slate-950 shadow-sm">
              <div className="relative">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-64 object-cover bg-slate-950"
                />
                <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600/90 text-white text-[10px] font-bold tracking-wide uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                  Live
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-900 border-t border-slate-800">
                <button
                  type="button"
                  onClick={switchCamera}
                  disabled={cameraStarting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Flip Camera
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeCamera}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={capturePhoto}
                    disabled={!cameraReady || cameraStarting}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Capture Photo
                  </button>
                </div>
              </div>
            </div>
          )}

          {imagePreview && !cameraOpen && (
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
              <img src={imagePreview} alt="Live captured complaint preview" className="w-full h-52 object-cover" />
              <div className="flex items-center justify-between px-3 py-2 bg-white border-t border-slate-200 text-xs">
                <span className="text-slate-600 font-medium truncate">
                  Captured: {imageFile?.name}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => startCamera()}
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retake
                  </button>
                  <button
                    type="button"
                    onClick={clearCapturedPhoto}
                    className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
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
                {locationStatus === 'granted' && userLocation && (
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                    Auto-synced
                  </span>
                )}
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
                  onChange={(e) => {
                    hasManualCoordsRef.current = true
                    setLatitude(e.target.value === '' ? '' : Number(e.target.value))
                  }}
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
                  onChange={(e) => {
                    hasManualCoordsRef.current = true
                    setLongitude(e.target.value === '' ? '' : Number(e.target.value))
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>

            <CivicMap
              pickerMode
              height="240px"
              selectedPosition={{ latitude, longitude }}
              onPickPosition={({ latitude: lat, longitude: lon }) => {
                hasManualCoordsRef.current = true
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
