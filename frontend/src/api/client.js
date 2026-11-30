import axios from 'axios'

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')

const api = axios.create({
  baseURL: API_BASE,
  timeout: 25000,
})

let activeRequests = 0
let slowTimer = null
let isSlow = false

function notifySlow(nextSlow) {
  if (isSlow === nextSlow) return
  isSlow = nextSlow
  window.dispatchEvent(new CustomEvent('civicmind:slow-request', { detail: { slow: nextSlow } }))
}

function startTracking() {
  activeRequests += 1
  if (activeRequests === 1 && !slowTimer) {
    slowTimer = setTimeout(() => {
      if (activeRequests > 0) notifySlow(true)
    }, 1800)
  }
}

function stopTracking() {
  activeRequests = Math.max(0, activeRequests - 1)
  if (activeRequests === 0) {
    if (slowTimer) {
      clearTimeout(slowTimer)
      slowTimer = null
    }
    notifySlow(false)
  }
}

function setAuthHeader(headers, token) {
  if (!headers) return
  if (typeof headers.set === 'function') {
    headers.set('Authorization', `Bearer ${token}`)
  } else {
    headers.Authorization = `Bearer ${token}`
  }
}

function clearAuthAndNotify() {
  localStorage.removeItem('civicmind_access')
  localStorage.removeItem('civicmind_refresh')
  localStorage.removeItem('civicmind_user')
  window.dispatchEvent(new Event('civicmind:auth-expired'))
}

api.interceptors.request.use((config) => {
  startTracking()
  const token = localStorage.getItem('civicmind_access')
  if (token) {
    setAuthHeader(config.headers, token)
  }
  return config
})

let isRefreshing = false
let refreshSubscribers = []

function onRefreshed(newToken) {
  refreshSubscribers.forEach((cb) => cb(newToken))
  refreshSubscribers = []
}

api.interceptors.response.use(
  (response) => {
    stopTracking()
    return response
  },
  async (error) => {
    stopTracking()
    const original = error.config
    const url = original?.url || ''
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/refresh') || url.includes('/auth/register')

    // Retry idempotent GET once if serverless cold start returned 502/503/504 or transient network error
    const method = (original?.method || 'get').toLowerCase()
    const status = error.response?.status
    if (
      original &&
      !original._coldRetry &&
      method === 'get' &&
      (!error.response || status === 502 || status === 503 || status === 504)
    ) {
      original._coldRetry = true
      await new Promise((r) => setTimeout(r, 900))
      return api(original)
    }

    if (status === 401 && original && !original._retry && !isAuthEndpoint) {
      const refresh = localStorage.getItem('civicmind_refresh')
      if (!refresh) {
        clearAuthAndNotify()
        return Promise.reject(error)
      }
      if (isRefreshing) {
        return new Promise((resolve) => {
          refreshSubscribers.push((token) => {
            setAuthHeader(original.headers, token)
            resolve(api(original))
          })
        })
      }
      original._retry = true
      isRefreshing = true
      try {
        const res = await axios.post(`${API_BASE}/auth/refresh/`, { refresh })
        const newAccess = res.data.access
        localStorage.setItem('civicmind_access', newAccess)
        if (res.data.refresh) {
          localStorage.setItem('civicmind_refresh', res.data.refresh)
        }
        onRefreshed(newAccess)
        setAuthHeader(original.headers, newAccess)
        return api(original)
      } catch (err) {
        clearAuthAndNotify()
        return Promise.reject(err)
      } finally {
        isRefreshing = false
      }
    }
    return Promise.reject(error)
  },
)

let lastWarmupAt = 0
export function warmUpBackend() {
  const now = Date.now()
  if (now - lastWarmupAt < 30000) return Promise.resolve()
  lastWarmupAt = now
  return api.get('/complaints/public_summary/').catch(() => {})
}

export default api
