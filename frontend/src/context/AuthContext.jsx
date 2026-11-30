import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)
const LOCATION_STORAGE_KEY = 'civicmind_user_location'

function readStoredLocation() {
  try {
    const raw = sessionStorage.getItem(LOCATION_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const token = localStorage.getItem('civicmind_access')
      const raw = localStorage.getItem('civicmind_user')
      return token && raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('civicmind_access')))
  const [userLocation, setUserLocation] = useState(readStoredLocation)
  const [locationStatus, setLocationStatus] = useState(() =>
    readStoredLocation() ? 'granted' : 'idle',
  )

  const requestLocationAccess = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationStatus('unsupported')
      return Promise.resolve(null)
    }
    setLocationStatus('requesting')
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
            accuracy: Math.round(pos.coords.accuracy || 0),
            updatedAt: new Date().toISOString(),
          }
          try {
            sessionStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(coords))
          } catch {
            // Ignore storage quota errors
          }
          setUserLocation(coords)
          setLocationStatus('granted')
          resolve(coords)
        },
        () => {
          setLocationStatus('denied')
          resolve(null)
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
      )
    })
  }, [])

  const persistSession = useCallback((data) => {
    localStorage.setItem('civicmind_access', data.access)
    localStorage.setItem('civicmind_refresh', data.refresh)
    localStorage.setItem('civicmind_user', JSON.stringify(data.user))
    setUser(data.user)
  }, [])

  const clearSession = useCallback(() => {
    localStorage.removeItem('civicmind_access')
    localStorage.removeItem('civicmind_refresh')
    localStorage.removeItem('civicmind_user')
    try {
      sessionStorage.removeItem(LOCATION_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
    setUser(null)
    setUserLocation(null)
    setLocationStatus('idle')
  }, [])

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('civicmind_access')
    if (!token) {
      clearSession()
      setLoading(false)
      return
    }
    try {
      const res = await api.get('/auth/me/')
      localStorage.setItem('civicmind_user', JSON.stringify(res.data))
      setUser(res.data)
      if (!readStoredLocation()) {
        requestLocationAccess()
      }
    } catch {
      clearSession()
    } finally {
      setLoading(false)
    }
  }, [clearSession, requestLocationAccess])

  useEffect(() => {
    refreshProfile()
  }, [refreshProfile])

  useEffect(() => {
    const onExpired = () => clearSession()
    window.addEventListener('civicmind:auth-expired', onExpired)
    return () => window.removeEventListener('civicmind:auth-expired', onExpired)
  }, [clearSession])

  const login = async ({ identifier, password, expected_role }) => {
    const res = await api.post('/auth/login/', { identifier, password, expected_role })
    persistSession(res.data)
    // Prompt for location access immediately upon login without blocking navigation
    requestLocationAccess()
    return res.data.user
  }

  const register = async (payload) => {
    const res = await api.post('/auth/register/', payload)
    persistSession(res.data)
    requestLocationAccess()
    return res.data.user
  }

  const logout = async () => {
    const refresh = localStorage.getItem('civicmind_refresh')
    try {
      await api.post('/auth/logout/', { refresh })
    } catch {
      // Ignore errors if token already expired
    } finally {
      clearSession()
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshProfile,
        userLocation,
        locationStatus,
        requestLocationAccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
