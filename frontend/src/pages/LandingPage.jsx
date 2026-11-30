import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Construction,
  Droplets,
  HelpCircle,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Waves,
  Zap,
} from 'lucide-react'
import api from '../api/client'
import { BackendWakeBanner } from '../components/LoadingState'
import { getHomeForRole } from '../components/ProtectedRoute'
import { useAuth } from '../context/AuthContext'

export default function LandingPage() {
  const { user } = useAuth()
  const [summary, setSummary] = useState(null)
  const [loadingStats, setLoadingStats] = useState(true)

  useEffect(() => {
    api
      .get('/complaints/public_summary/')
      .then((res) => setSummary(res.data))
      .catch(() => {})
      .finally(() => setLoadingStats(false))
  }, [])

  const features = [
    {
      icon: ClipboardList,
      title: 'Automatic Issue Categorization',
      desc: 'Every complaint is automatically sorted into the right civic service area and directed to the responsible municipal department.',
    },
    {
      icon: Clock,
      title: 'Urgency & Priority Assessment',
      desc: 'Safety hazards, utility breakdowns, and issues near schools or hospitals are flagged for rapid response.',
    },
    {
      icon: MapPin,
      title: 'Duplicate Report Grouping',
      desc: 'Nearby reports about the same neighborhood problem are linked together so field teams can resolve clusters efficiently.',
    },
    {
      icon: ShieldCheck,
      title: 'Verifiable Field Resolution',
      desc: 'Citizens track every stage of progress with officer inspection remarks, before-and-after photos, and resolution ratings.',
    },
  ]

  const civicCategories = [
    { name: 'Road & Potholes', desc: 'Damaged roads, craters, footpaths, and sunken manholes', icon: Construction },
    { name: 'Water Supply & Leakage', desc: 'Pipeline bursts, supply shortages, and tap contamination', icon: Droplets },
    { name: 'Waste Management', desc: 'Overflowing bins, missed pickups, and illegal dumping', icon: Trash2 },
    { name: 'Drainage & Sanitation', desc: 'Blocked drains, waterlogging, and sewage overflows', icon: Waves },
    { name: 'Electricity & Streetlights', desc: 'Dark streets, damaged poles, and exposed wiring hazards', icon: Zap },
    { name: 'Public Infrastructure', desc: 'Bus shelters, parks, libraries, and municipal facilities', icon: Building2 },
    { name: 'Public Safety', desc: 'Broken traffic signals, unsafe structures, and street hazards', icon: ShieldAlert },
    { name: 'Other Civic Issues', desc: 'Noise nuisances, encroachments, and neighborhood concerns', icon: HelpCircle },
  ]

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-lg text-slate-900">CivicMind AI</span>
              <span className="hidden sm:inline text-xs text-slate-500 ml-2 border-l border-slate-200 pl-2">
                Smart Civic Grievance &amp; Governance
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/map"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 hidden sm:inline-block"
            >
              Live Civic Map
            </Link>
            {user ? (
              <Link
                to={getHomeForRole(user.role)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
              >
                Open {user.role.charAt(0) + user.role.slice(1).toLowerCase()} Portal
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
                >
                  Citizen Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-900 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(79,70,229,0.35),transparent_50%)]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 relative grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" />
              Smart Civic Grievance &amp; Governance System
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              From Citizen Complaints to <span className="text-indigo-400">Intelligent Governance.</span>
            </h1>
            <p className="text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">
              CivicMind AI connects citizens, municipal field officers, and city administrators on one
              transparent platform—turning everyday neighborhood issues like potholes, water leaks,
              garbage buildup, and broken streetlights into fast, accountable civic action.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to={user ? getHomeForRole(user.role) : '/register'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25"
              >
                {user ? 'Go to Dashboard' : 'Report an Issue as Citizen'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-sm"
              >
                Officer / Admin Portal
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <BackendWakeBanner compact />
            </div>
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-5">
              <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Total Grievances</p>
              <p className="text-3xl font-extrabold text-white mt-2">
                {loadingStats ? (
                  <span className="inline-block h-8 w-14 rounded bg-slate-700 animate-pulse" />
                ) : (
                  summary?.total_complaints ?? '0'
                )}
              </p>
              <p className="text-xs text-indigo-300 mt-1">Reported across the city</p>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-5">
              <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Resolution Rate</p>
              <p className="text-3xl font-extrabold text-emerald-400 mt-2">
                {loadingStats ? (
                  <span className="inline-block h-8 w-16 rounded bg-slate-700 animate-pulse" />
                ) : (
                  `${summary?.resolution_rate ?? 0}%`
                )}
              </p>
              <p className="text-xs text-slate-400 mt-1">Verified with field photos</p>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-5">
              <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Active Field Work</p>
              <p className="text-3xl font-extrabold text-amber-400 mt-2">
                {loadingStats ? (
                  <span className="inline-block h-8 w-14 rounded bg-slate-700 animate-pulse" />
                ) : (
                  summary?.active_in_progress ?? '0'
                )}
              </p>
              <p className="text-xs text-slate-400 mt-1">Assigned &amp; in progress</p>
            </div>
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-5">
              <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Civic Departments</p>
              <p className="text-3xl font-extrabold text-sky-400 mt-2">
                {loadingStats ? (
                  <span className="inline-block h-8 w-12 rounded bg-slate-700 animate-pulse" />
                ) : (
                  summary?.departments_connected ?? '7'
                )}
              </p>
              <p className="text-xs text-slate-400 mt-1">Connected public agencies</p>
            </div>
          </div>
        </div>
      </section>

      {/* How the Platform Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            How CivicMind AI Improves Civic Governance
          </h2>
          <p className="text-slate-600 mt-2 text-sm sm:text-base">
            Built to eliminate delays, route grievances accurately, and keep citizens informed at every step.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f) => {
            const Icon = f.icon
            return (
              <div
                key={f.title}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-base">{f.title}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{f.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Civic Services Covered */}
      <section className="bg-white border-t border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Civic Issues You Can Report
            </h2>
            <p className="text-slate-600 mt-2 text-sm sm:text-base">
              Report problems across eight essential public service categories with exact location pins and photos.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {civicCategories.map((cat) => {
              const Icon = cat.icon
              return (
                <div key={cat.name} className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-start gap-3">
                  <div className="h-9 w-9 rounded-lg bg-white border border-slate-200 text-indigo-600 flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{cat.name}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{cat.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Three Portals */}
      <section className="bg-slate-50 border-t border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              One Platform for Every Stakeholder
            </h2>
            <p className="text-slate-600 mt-2 text-sm sm:text-base">
              Dedicated portals empower citizens, field officers, and city administrators to work together seamlessly.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                role: 'Citizen Portal',
                icon: Users,
                points: [
                  'Pin exact issue locations on an interactive city map',
                  'Upload photos and receive instant priority & department routing',
                  'Track live progress updates and rate completed repairs',
                ],
              },
              {
                role: 'Government Officer Portal',
                icon: CheckCircle2,
                points: [
                  'Receive balanced field assignments for your department',
                  'Accept or decline tasks with clear justification notes',
                  'Upload before-and-after inspection photographs as proof of work',
                ],
              },
              {
                role: 'Administrator Console',
                icon: ShieldCheck,
                points: [
                  'Monitor city-wide grievance trends and neighborhood hotspots',
                  'Coordinate departments, officers, categories, and response targets',
                  'Review resolution quality and full accountability records',
                ],
              },
            ].map((card) => {
              const Icon = card.icon
              return (
                <div key={card.role} className="rounded-2xl border border-slate-200 p-6 bg-white shadow-xs">
                  <div className="flex items-center gap-3 mb-4">
                    <Icon className="h-5 w-5 text-indigo-600" />
                    <h3 className="font-bold text-slate-900">{card.role}</h3>
                  </div>
                  <ul className="space-y-2.5 text-sm text-slate-600">
                    {card.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}
