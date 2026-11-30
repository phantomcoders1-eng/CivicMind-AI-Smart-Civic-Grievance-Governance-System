import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Shield, Sparkles, UserCheck, Users } from 'lucide-react'
import { warmUpBackend } from '../api/client'
import { BackendWakeBanner } from '../components/LoadingState'
import { useAuth } from '../context/AuthContext'
import { getHomeForRole } from '../components/ProtectedRoute'

const DEMO_ACCOUNTS = [
  { role: 'CITIZEN', label: 'Demo Citizen', identifier: 'citizen1', pass: 'Citizen@123', hint: 'Ananya Iyer' },
  { role: 'OFFICER', label: 'Demo Officer', identifier: 'officer.roads', pass: 'Officer@123', hint: 'Roads Dept' },
  { role: 'ADMIN', label: 'Demo Admin', identifier: 'admin', pass: 'Admin@123', hint: 'City Admin' },
]

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [roleTab, setRoleTab] = useState('CITIZEN')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    warmUpBackend()
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const user = await login({ identifier, password, expected_role: roleTab })
      navigate(getHomeForRole(user.role))
    } catch (err) {
      const msg =
        err.response?.data?.non_field_errors?.[0] ||
        err.response?.data?.detail ||
        'Sign in failed. Please verify your credentials.'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const fillDemo = (demo) => {
    setRoleTab(demo.role)
    setIdentifier(demo.identifier)
    setPassword(demo.pass)
    setError('')
  }

  const tabs = [
    { id: 'CITIZEN', label: 'Citizen', icon: Users },
    { id: 'OFFICER', label: 'Officer', icon: UserCheck },
    { id: 'ADMIN', label: 'Admin', icon: Shield },
  ]

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="bg-slate-900 px-6 py-6 text-white">
          <Link to="/" className="inline-flex items-center gap-2 text-indigo-300 text-xs font-semibold mb-2">
            <Sparkles className="h-4 w-4" />
            CivicMind AI Governance
          </Link>
          <h1 className="text-2xl font-bold">Sign In to Portal</h1>
          <p className="text-xs text-slate-400 mt-1">From Citizen Complaints to Intelligent Governance.</p>
        </div>

        <div className="p-6 space-y-5">
          {/* Role tabs */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
            {tabs.map((t) => {
              const Icon = t.icon
              const active = roleTab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRoleTab(t.id)}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              )
            })}
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <BackendWakeBanner compact />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username or Email</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. citizen1 or admin@civicmind.gov"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Signing in...' : `Sign In as ${roleTab.charAt(0) + roleTab.slice(1).toLowerCase()}`}
            </button>
          </form>

          {/* Demo credentials */}
          <div className="pt-3 border-t border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Quick Demo Access
            </p>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((d) => (
                <button
                  key={d.role}
                  type="button"
                  onClick={() => fillDemo(d)}
                  className="p-2 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/50 text-left transition-colors cursor-pointer"
                >
                  <p className="text-[11px] font-bold text-slate-800">{d.label}</p>
                  <p className="text-[10px] text-slate-500 truncate">{d.hint}</p>
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-slate-600">
            New citizen?{' '}
            <Link to="/register" className="font-semibold text-indigo-600 hover:underline">
              Create a Citizen Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    phone: '',
    address: '',
    password: '',
    confirm_password: '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    warmUpBackend()
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await register(form)
      navigate('/citizen/dashboard')
    } catch (err) {
      const data = err.response?.data
      const firstErr = data
        ? Object.values(data).flat()[0]
        : 'Registration failed. Please check your details.'
      setError(typeof firstErr === 'string' ? firstErr : 'Registration error.')
    } finally {
      setSubmitting(false)
    }
  }

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        <div className="bg-slate-900 px-6 py-5 text-white">
          <Link to="/" className="inline-flex items-center gap-2 text-indigo-300 text-xs font-semibold mb-1">
            <Sparkles className="h-4 w-4" />
            CivicMind AI
          </Link>
          <h1 className="text-2xl font-bold">Citizen Registration</h1>
          <p className="text-xs text-slate-400 mt-1">Report civic issues, track resolution, and view AI insights.</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <BackendWakeBanner compact />

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">First Name</label>
              <input
                type="text"
                required
                value={form.first_name}
                onChange={update('first_name')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name</label>
              <input
                type="text"
                required
                value={form.last_name}
                onChange={update('last_name')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
              <input
                type="text"
                required
                value={form.username}
                onChange={update('username')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={update('phone')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={update('email')}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Residential Address</label>
            <input
              type="text"
              value={form.address}
              onChange={update('address')}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={update('password')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.confirm_password}
                onChange={update('confirm_password')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Creating Account...' : 'Register & Enter Citizen Portal'}
          </button>

          <p className="text-center text-xs text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-indigo-600 hover:underline">
              Sign In
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
