import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function getHomeForRole(role) {
  if (role === 'ADMIN') return '/admin/dashboard'
  if (role === 'OFFICER') return '/officer/dashboard'
  return '/citizen/dashboard'
}

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading CivicMind AI...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeForRole(user.role)} replace />
  }

  return children
}
