import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import AdminAIMonitorPage from './pages/AdminAIMonitorPage'
import AdminAuditLogsPage from './pages/AdminAuditLogsPage'
import AdminDashboard from './pages/AdminDashboard'
import AdminManagePage from './pages/AdminManagePage'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import CitizenDashboard from './pages/CitizenDashboard'
import ComplaintDetailPage from './pages/ComplaintDetailPage'
import ComplaintsListPage from './pages/ComplaintsListPage'
import InteractiveMapPage from './pages/InteractiveMapPage'
import LandingPage from './pages/LandingPage'
import NotificationsPage from './pages/NotificationsPage'
import OfficerDashboard from './pages/OfficerDashboard'
import SubmitComplaintPage from './pages/SubmitComplaintPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/map" element={<InteractiveMapPage />} />

          {/* Citizen Portal */}
          <Route
            path="/citizen/dashboard"
            element={
              <ProtectedRoute allowedRoles={['CITIZEN']}>
                <CitizenDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/citizen/submit"
            element={
              <ProtectedRoute allowedRoles={['CITIZEN']}>
                <SubmitComplaintPage />
              </ProtectedRoute>
            }
          />

          {/* Officer Portal */}
          <Route
            path="/officer/dashboard"
            element={
              <ProtectedRoute allowedRoles={['OFFICER']}>
                <OfficerDashboard />
              </ProtectedRoute>
            }
          />

          {/* Admin Portal */}
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/manage"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminManagePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/ai-monitor"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminAIMonitorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/audit-logs"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminAuditLogsPage />
              </ProtectedRoute>
            }
          />

          {/* Shared Authenticated Routes */}
          <Route
            path="/complaints"
            element={
              <ProtectedRoute allowedRoles={['CITIZEN', 'OFFICER', 'ADMIN']}>
                <ComplaintsListPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/complaints/:id"
            element={
              <ProtectedRoute allowedRoles={['CITIZEN', 'OFFICER', 'ADMIN']}>
                <ComplaintDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute allowedRoles={['CITIZEN', 'OFFICER', 'ADMIN']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
