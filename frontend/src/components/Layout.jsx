import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Bell,
  Bot,
  Building2,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  LocateFixed,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { BackendWakeBanner } from './LoadingState'

export default function Layout({ title, subtitle, children }) {
  const { user, logout, userLocation, locationStatus, requestLocationAccess } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const autoRequestedGeoRef = useRef(false)

  useEffect(() => {
    if (user && locationStatus === 'idle' && !autoRequestedGeoRef.current) {
      autoRequestedGeoRef.current = true
      requestLocationAccess()
    }
  }, [user, locationStatus, requestLocationAccess])

  useEffect(() => {
    let active = true
    const fetchUnread = async () => {
      try {
        const res = await api.get('/notifications/')
        const list = res.data.results || res.data || []
        if (active) {
          setUnreadCount(list.filter((n) => !n.is_read).length)
        }
      } catch {
        // Ignore silent polling errors
      }
    }
    fetchUnread()
    const id = setInterval(fetchUnread, 30000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const navItems = []
  if (user?.role === 'CITIZEN') {
    navItems.push(
      { to: '/citizen/dashboard', label: 'Citizen Dashboard', icon: LayoutDashboard },
      { to: '/citizen/submit', label: 'Report Civic Issue', icon: FilePlus2 },
      { to: '/complaints', label: 'My Complaints', icon: ClipboardList },
      { to: '/map', label: 'Live Civic Map', icon: MapPin },
      { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    )
  } else if (user?.role === 'OFFICER') {
    navItems.push(
      { to: '/officer/dashboard', label: 'Officer Workspace', icon: LayoutDashboard },
      { to: '/complaints', label: 'Assigned Complaints', icon: ClipboardList },
      { to: '/map', label: 'Geospatial Map', icon: MapPin },
      { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    )
  } else if (user?.role === 'ADMIN') {
    navItems.push(
      { to: '/admin/dashboard', label: 'Governance Overview', icon: LayoutDashboard },
      { to: '/complaints', label: 'All Complaints', icon: ClipboardList },
      { to: '/map', label: 'City Hotspot Map', icon: MapPin },
      { to: '/admin/manage', label: 'Depts, Users & Rules', icon: Building2 },
      { to: '/admin/ai-monitor', label: 'AI Engine Monitor', icon: Bot },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
      { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    )
  }

  const roleColor =
    user?.role === 'ADMIN'
      ? 'bg-indigo-100 text-indigo-800'
      : user?.role === 'OFFICER'
        ? 'bg-emerald-100 text-emerald-800'
        : 'bg-sky-100 text-sky-800'

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-68 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-white block leading-none">
                CivicMind AI
              </span>
              <span className="text-[11px] text-slate-400">Intelligent Governance</span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-500 text-white">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-900/70">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-9 w-9 rounded-full bg-slate-700 flex items-center justify-center font-bold text-sm text-white">
              {(user?.first_name?.[0] || user?.username?.[0] || 'U').toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">
                {user?.full_name || user?.username}
              </p>
              <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 ${roleColor}`}>
                {user?.role}
              </span>
            </div>
          </div>
          {user?.department_name && (
            <p className="text-xs text-slate-400 mb-3 truncate">{user.department_name}</p>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">{title}</h1>
              {subtitle && <p className="text-xs sm:text-sm text-slate-500 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {locationStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={requestLocationAccess}
                title={
                  userLocation
                    ? `GPS synced: ${userLocation.latitude}, ${userLocation.longitude}`
                    : 'Click to grant GPS location access'
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                  locationStatus === 'granted' && userLocation
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : locationStatus === 'denied'
                      ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {locationStatus === 'requesting'
                  ? 'Locating...'
                  : locationStatus === 'granted' && userLocation
                    ? 'Location Active'
                    : locationStatus === 'denied'
                      ? 'Allow Location'
                      : 'Enable GPS'}
              </button>
            )}
            {user?.role === 'CITIZEN' && (
              <Link
                to="/citizen/submit"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                New Complaint
              </Link>
            )}
            <Link
              to="/notifications"
              className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <BackendWakeBanner />
          {children}
        </main>
      </div>
    </div>
  )
}
