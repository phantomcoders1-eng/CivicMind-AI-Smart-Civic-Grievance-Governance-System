import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Camera, RefreshCw, Trash2, Video, X } from 'lucide-react'

/**
 * Reusable live-camera photo capture widget using getUserMedia + offscreen canvas.
 */
export default function LivePhotoCapture({
  label = 'Live Photo Capture',
  file,
  onChange,
  buttonLabel = 'Open Live Camera',
  retakeLabel = 'Retake Live Photo',
  captureFilenamePrefix = 'civic_live',
  compact = false,
}) {
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraStarting, setCameraStarting] = useState(false)
  const [cameraReady, setCameraReady] = useState(false)
  const [facingMode, setFacingMode] = useState('environment')
  const [cameraError, setCameraError] = useState('')

  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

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
    return () => stopCameraStream()
  }, [stopCameraStream])

  useEffect(() => {
    if (cameraOpen && streamRef.current && videoRef.current && !videoRef.current.srcObject) {
      videoRef.current.srcObject = streamRef.current
      videoRef.current.play().catch(() => {})
    }
  }, [cameraOpen])

  const closeCamera = useCallback(() => {
    stopCameraStream()
    setCameraOpen(false)
  }, [stopCameraStream])

  const startCamera = useCallback(
    async (mode = facingMode) => {
      setCameraError('')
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
          setCameraError('Unable to access live camera. Check permissions and ensure no other app is using it.')
        }
      } finally {
        setCameraStarting(false)
      }
    },
    [facingMode, stopCameraStream],
  )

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
        const capturedFile = new File([blob], `${captureFilenamePrefix}_${Date.now()}.jpg`, {
          type: 'image/jpeg',
        })
        onChange(capturedFile)
        setCameraError('')
        closeCamera()
      },
      'image/jpeg',
      0.85,
    )
  }

  return (
    <div className="space-y-2">
      {label && <label className="block text-xs font-semibold text-slate-700">{label}</label>}

      {!cameraOpen ? (
        <button
          type="button"
          onClick={() => startCamera()}
          className={`w-full flex items-center justify-center gap-2 px-3 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/60 hover:bg-indigo-100/70 text-xs font-semibold text-indigo-700 cursor-pointer transition-colors ${
            compact ? 'py-2' : 'py-2.5'
          }`}
        >
          <Camera className="h-4 w-4 text-indigo-600" />
          <span>{file ? retakeLabel : buttonLabel}</span>
        </button>
      ) : (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700">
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

      {cameraError && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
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
              className={`w-full object-cover bg-slate-950 ${compact ? 'h-48' : 'h-64'}`}
            />
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[10px] font-bold tracking-wide uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
              Live
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-900 border-t border-slate-800">
            <button
              type="button"
              onClick={switchCamera}
              disabled={cameraStarting}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Flip
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeCamera}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={capturePhoto}
                disabled={!cameraReady || cameraStarting}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5" />
                Capture
              </button>
            </div>
          </div>
        </div>
      )}

      {previewUrl && !cameraOpen && (
        <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
          <img
            src={previewUrl}
            alt="Live captured preview"
            className={`w-full object-cover ${compact ? 'h-36' : 'h-52'}`}
          />
          <div className="flex items-center justify-between px-3 py-2 bg-white border-t border-slate-200 text-xs">
            <span className="text-slate-600 font-medium truncate">Captured: {file?.name}</span>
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
                onClick={() => onChange(null)}
                className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
