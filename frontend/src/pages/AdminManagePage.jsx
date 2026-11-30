import { useEffect, useState } from 'react'
import { Building2, Plus, Sliders, Users } from 'lucide-react'
import api from '../api/client'
import Layout from '../components/Layout'

export default function AdminManagePage() {
  const [tab, setTab] = useState('departments')
  const [departments, setDepartments] = useState([])
  const [users, setUsers] = useState([])
  const [categories, setCategories] = useState([])
  const [priorities, setPriorities] = useState([])
  const [msg, setMsg] = useState('')

  // Forms
  const [deptForm, setDeptForm] = useState({ name: '', code: '', sla_hours: 48, contact_email: '' })
  const [officerForm, setOfficerForm] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    password: 'Officer@123',
    role: 'OFFICER',
    department: '',
    badge_id: '',
  })

  const loadAll = async () => {
    const [d, u, c, p] = await Promise.all([
      api.get('/accounts/departments/'),
      api.get('/accounts/users/'),
      api.get('/categories/'),
      api.get('/priorities/'),
    ])
    setDepartments(d.data.results || d.data)
    setUsers(u.data.results || u.data)
    setCategories(c.data.results || c.data)
    setPriorities(p.data.results || p.data)
  }

  useEffect(() => {
    loadAll().catch(() => {})
  }, [])

  const createDepartment = async (e) => {
    e.preventDefault()
    setMsg('')
    await api.post('/accounts/departments/', deptForm)
    setDeptForm({ name: '', code: '', sla_hours: 48, contact_email: '' })
    setMsg('Department added successfully.')
    loadAll()
  }

  const createUser = async (e) => {
    e.preventDefault()
    setMsg('')
    await api.post('/accounts/users/', {
      ...officerForm,
      department: officerForm.department || null,
    })
    setOfficerForm({
      username: '',
      email: '',
      first_name: '',
      last_name: '',
      password: 'Officer@123',
      role: 'OFFICER',
      department: '',
      badge_id: '',
    })
    setMsg('User account created.')
    loadAll()
  }

  const toggleUserActive = async (u) => {
    await api.patch(`/accounts/users/${u.id}/`, { is_active: !u.is_active })
    loadAll()
  }

  const updatePrioritySLA = async (p, sla) => {
    await api.patch(`/priorities/${p.id}/`, { sla_hours: Number(sla) })
    setMsg(`Updated SLA for ${p.label}.`)
    loadAll()
  }

  return (
    <Layout
      title="Departments, Users & Governance Rules"
      subtitle="Manage municipal departments, citizens & field officers, complaint categories, and priority SLAs."
    >
      <div className="space-y-6">
        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            {msg}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'departments', label: 'Departments', icon: Building2 },
            { id: 'users', label: 'Citizens & Officers', icon: Users },
            { id: 'rules', label: 'Categories & Priorities', icon: Sliders },
          ].map((t) => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  tab === t.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            )
          })}
        </div>

        {tab === 'departments' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <form
              onSubmit={createDepartment}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs h-fit"
            >
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-indigo-600" /> Add Department
              </h3>
              <input
                type="text"
                required
                placeholder="Department Name"
                value={deptForm.name}
                onChange={(e) => setDeptForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <input
                type="text"
                required
                placeholder="Code (e.g. ENV-01)"
                value={deptForm.code}
                onChange={(e) => setDeptForm((f) => ({ ...f, code: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <input
                type="email"
                placeholder="Contact Email"
                value={deptForm.contact_email}
                onChange={(e) => setDeptForm((f) => ({ ...f, contact_email: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <input
                type="number"
                placeholder="SLA Hours"
                value={deptForm.sla_hours}
                onChange={(e) => setDeptForm((f) => ({ ...f, sla_hours: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <button className="w-full py-2.5 rounded-lg bg-indigo-600 text-white font-semibold cursor-pointer">
                Create Department
              </button>
            </form>

            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Officers</th>
                    <th className="px-4 py-3">Active Queue</th>
                    <th className="px-4 py-3">SLA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departments.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-mono font-bold text-indigo-700">{d.code}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{d.name}</td>
                      <td className="px-4 py-3">{d.officer_count}</td>
                      <td className="px-4 py-3">{d.active_complaint_count}</td>
                      <td className="px-4 py-3">{d.sla_hours}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <form
              onSubmit={createUser}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs h-fit"
            >
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-indigo-600" /> Provision Officer / User
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="First Name"
                  value={officerForm.first_name}
                  onChange={(e) => setOfficerForm((f) => ({ ...f, first_name: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
                <input
                  type="text"
                  required
                  placeholder="Last Name"
                  value={officerForm.last_name}
                  onChange={(e) => setOfficerForm((f) => ({ ...f, last_name: e.target.value }))}
                  className="px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Username"
                value={officerForm.username}
                onChange={(e) => setOfficerForm((f) => ({ ...f, username: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={officerForm.email}
                onChange={(e) => setOfficerForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <select
                value={officerForm.role}
                onChange={(e) => setOfficerForm((f) => ({ ...f, role: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="OFFICER">Government Officer</option>
                <option value="CITIZEN">Citizen</option>
                <option value="ADMIN">Administrator</option>
              </select>
              <select
                value={officerForm.department}
                onChange={(e) => setOfficerForm((f) => ({ ...f, department: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="">No Department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Badge ID (for officers)"
                value={officerForm.badge_id}
                onChange={(e) => setOfficerForm((f) => ({ ...f, badge_id: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <input
                type="password"
                required
                placeholder="Initial Password"
                value={officerForm.password}
                onChange={(e) => setOfficerForm((f) => ({ ...f, password: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
              <button className="w-full py-2.5 rounded-lg bg-indigo-600 text-white font-semibold cursor-pointer">
                Create Account
              </button>
            </form>

            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{u.full_name}</p>
                        <p className="text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold">{u.role}</td>
                      <td className="px-4 py-3">{u.department_name || '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => toggleUserActive(u)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold cursor-pointer"
                        >
                          {u.is_active ? 'Disable' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'rules' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900">Complaint Categories ({categories.length})</h3>
              <div className="divide-y divide-slate-100 text-xs">
                {categories.map((cat) => (
                  <div key={cat.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{cat.name}</p>
                      <p className="text-slate-500">Default Dept: {cat.default_department_name || '—'}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700">
                      {cat.default_priority}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900">Priority SLA Thresholds</h3>
              <div className="divide-y divide-slate-100 text-xs">
                {priorities.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">{p.label}</p>
                      <p className="text-slate-500">{p.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-slate-500">SLA (hrs):</span>
                      <input
                        type="number"
                        defaultValue={p.sla_hours}
                        onBlur={(e) => {
                          if (Number(e.target.value) !== p.sla_hours) {
                            updatePrioritySLA(p, e.target.value)
                          }
                        }}
                        className="w-16 px-2 py-1 rounded border border-slate-300 font-mono text-center"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}
