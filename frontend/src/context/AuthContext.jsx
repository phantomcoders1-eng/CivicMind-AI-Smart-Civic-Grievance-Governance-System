import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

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
    setUser(null)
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
    } catch {
      clearSession()
    } finally {
      setLoading(false)
    }
  }, [clearSession])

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
    return res.data.user
  }

  const register = async (payload) => {
    const res = await api.post('/auth/register/', payload)
    persistSession(res.data)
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
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
