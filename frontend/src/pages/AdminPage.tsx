import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../lib/api'
import { useThemeStore } from '../store/themeStore'
import { User, Season, Event, Match } from '../types'

type Tab = 'players' | 'seasons' | 'events' | 'matches' | 'theme' | 'moderators' | 'audit'

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>('players')

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'players', label: 'Players', icon: '👥' },
    { id: 'seasons', label: 'Seasons', icon: '📅' },
    { id: 'events', label: 'Events', icon: '🎯' },
    { id: 'matches', label: 'Matches', icon: '🎲' },
    { id: 'theme', label: 'Theme', icon: '🎨' },
    { id: 'moderators', label: 'Mods', icon: '🛡' },
    { id: 'audit', label: 'Audit', icon: '📋' },
  ]

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-4">
      <h1 className="text-xl font-bold text-yellow-400">⚙️ Master Admin Panel</h1>

      {/* Tab navigation */}
      <div className="flex gap-1 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${
              tab === t.id ? 'bg-yellow-600 text-white' : 'bg-[var(--surface)] text-gray-400 hover:text-gray-200'
            }`}>
            <span>{t.icon}</span><span>{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'players' && <AdminPlayers />}
      {tab === 'seasons' && <AdminSeasons />}
      {tab === 'events' && <AdminEvents />}
      {tab === 'matches' && <AdminMatches />}
      {tab === 'theme' && <AdminTheme />}
      {tab === 'moderators' && <AdminModerators />}
      {tab === 'audit' && <AdminAudit />}
    </div>
  )
}

function AdminPlayers() {
  const [search, setSearch] = useState('')
  const qc = useQueryClient()

  const { data: players } = useQuery<User[]>({
    queryKey: ['admin-players', search],
    queryFn: () => api.get(`/admin/players?search=${search}`).then(r => r.data)
  })

  const suspend = async (id: string, suspended: boolean) => {
    await api.patch(`/admin/players/${id}/suspend`, { suspended: !suspended })
    qc.invalidateQueries({ queryKey: ['admin-players'] })
  }

  return (
    <div className="space-y-3">
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search players..."
        className="w-full bg-[var(--surface)] border border-gray-700 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none" />
      <div className="bg-[var(--surface)] rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-800 text-gray-400 text-xs uppercase">
              <th className="py-2 pl-4 text-left">P#</th>
              <th className="py-2 text-left">Name</th>
              <th className="py-2 text-right">1v1 Elo</th>
              <th className="py-2 text-right">Draw Elo</th>
              <th className="py-2 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {players?.map(p => (
              <tr key={p.id} className={`border-t border-gray-700/50 ${p.suspended ? 'opacity-50' : ''}`}>
                <td className="py-2 pl-4 font-mono text-gray-400">{p.playerNumber}</td>
                <td className="py-2 text-gray-100">{p.displayName}</td>
                <td className="py-2 text-right font-mono text-emerald-400">{Math.round(p.elo1v1)}</td>
                <td className="py-2 text-right font-mono text-emerald-400">{Math.round(p.eloDraw)}</td>
                <td className="py-2 pr-4 text-right">
                  <button onClick={() => suspend(p.id, p.suspended)}
                    className={`text-xs px-2 py-1 rounded ${p.suspended ? 'bg-green-800 text-green-300' : 'bg-red-900 text-red-300'}`}>
                    {p.suspended ? 'Unsuspend' : 'Suspend'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function AdminSeasons() {
  const qc = useQueryClient()
  const [newName, setNewName] = useState('')
  const [newMode, setNewMode] = useState<'ONE_V_ONE' | 'DRAW'>('ONE_V_ONE')

  const { data: seasons } = useQuery<Season[]>({
    queryKey: ['admin-seasons'],
    queryFn: () => api.get('/seasons').then(r => r.data)
  })

  const create = async () => {
    if (!newName.trim()) return
    await api.post('/admin/seasons', { name: newName, mode: newMode })
    setNewName('')
    qc.invalidateQueries({ queryKey: ['admin-seasons'] })
  }

  const start = async (id: string) => {
    await api.patch(`/admin/seasons/${id}/start`)
    qc.invalidateQueries({ queryKey: ['admin-seasons'] })
  }

  const end = async (id: string) => {
    await api.patch(`/admin/seasons/${id}/end`)
    qc.invalidateQueries({ queryKey: ['admin-seasons'] })
  }

  return (
    <div className="space-y-4">
      <div className="bg-[var(--surface)] rounded-xl p-4 space-y-3">
        <h3 className="font-bold text-gray-300">Create New Season</h3>
        <div className="flex gap-3 flex-wrap">
          <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Season name"
            className="flex-1 min-w-[200px] bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none" />
          <select value={newMode} onChange={e => setNewMode(e.target.value as 'ONE_V_ONE' | 'DRAW')}
            className="bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white">
            <option value="ONE_V_ONE">1v1</option>
            <option value="DRAW">Draw</option>
          </select>
          <button onClick={create} className="px-4 py-2 rounded-lg bg-yellow-600 text-white font-bold">Create</button>
        </div>
      </div>

      <div className="space-y-2">
        {seasons?.map(s => (
          <div key={s.id} className="bg-[var(--surface)] rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="font-bold">{s.name}</p>
              <p className="text-xs text-gray-400">{s.mode} · {s.status}</p>
            </div>
            <div className="flex gap-2">
              {s.status === 'PENDING' && (
                <button onClick={() => start(s.id)} className="px-3 py-1 text-sm rounded bg-emerald-700 text-white">Start</button>
              )}
              {s.status === 'ACTIVE' && (
                <button onClick={() => end(s.id)} className="px-3 py-1 text-sm rounded bg-red-800 text-white">End Season</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

interface EventForm {
  name: string
  type: string
  mode: string
  prizeAmount: string
  fieldSize: string
  eventPoints: string
  requiresRegistration: boolean
}

function AdminEvents() {
  const qc = useQueryClient()
  const [form, setForm] = useState<EventForm>({ name: '', type: 'TOURNAMENT', mode: 'ONE_V_ONE', prizeAmount: '', fieldSize: '', eventPoints: '', requiresRegistration: true })

  const { data: events } = useQuery<Event[]>({
    queryKey: ['admin-events'],
    queryFn: () => api.get('/events/active').then(r => r.data)
  })

  const create = async () => {
    await api.post('/admin/events', {
      ...form,
      prizeAmount: form.prizeAmount ? +form.prizeAmount : null,
      fieldSize: form.fieldSize ? +form.fieldSize : null,
      eventPoints: form.eventPoints ? +form.eventPoints : null,
    })
    qc.invalidateQueries({ queryKey: ['admin-events'] })
  }

  const setField = (k: keyof EventForm, v: string | boolean) => setForm(f => ({ ...f, [k]: v }))

  return (
    <div className="space-y-4">
      <div className="bg-[var(--surface)] rounded-xl p-4 space-y-3">
        <h3 className="font-bold text-gray-300">Create Event</h3>
        <div className="grid grid-cols-1 gap-3">
          <input value={form.name} onChange={e => setField('name', e.target.value)} placeholder="Event name"
            className="bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white w-full focus:border-yellow-500 focus:outline-none" />
          <div className="flex gap-2 flex-wrap">
            <select value={form.type} onChange={e => setField('type', e.target.value)}
              className="bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white">
              <option value="TOURNAMENT">Tournament</option>
              <option value="SPECIAL_EVENT">Special Event</option>
            </select>
            <select value={form.mode} onChange={e => setField('mode', e.target.value)}
              className="bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white">
              <option value="ONE_V_ONE">1v1</option>
              <option value="DRAW">Draw</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input value={form.prizeAmount} onChange={e => setField('prizeAmount', e.target.value)} placeholder="Prize $"
              className="bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none" />
            <input value={form.fieldSize} onChange={e => setField('fieldSize', e.target.value)} placeholder="Field size"
              className="bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none" />
            <input value={form.eventPoints} onChange={e => setField('eventPoints', e.target.value)} placeholder="Event pts"
              className="bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none" />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" checked={form.requiresRegistration} onChange={e => setField('requiresRegistration', e.target.checked)} />
            Requires Registration
          </label>
          <button onClick={create} className="py-2 rounded-lg bg-yellow-600 text-white font-bold">Create Event</button>
        </div>
      </div>
      <div className="space-y-2">
        {events?.map(ev => (
          <div key={ev.id} className="bg-[var(--surface)] rounded-xl p-4 flex justify-between items-center">
            <div>
              <p className="font-bold">{ev.name}</p>
              <p className="text-xs text-gray-400">{ev.type} · {ev.mode} · {ev.status}</p>
            </div>
            <div className="flex gap-2">
              {ev.status !== 'ACTIVE' && (
                <button onClick={() => api.patch(`/admin/events/${ev.id}/activate`).then(() => qc.invalidateQueries({ queryKey: ['admin-events'] }))}
                  className="text-xs px-2 py-1 rounded bg-emerald-700 text-white">Activate</button>
              )}
              {ev.status === 'ACTIVE' && (
                <button onClick={() => api.patch(`/admin/events/${ev.id}/deactivate`).then(() => qc.invalidateQueries({ queryKey: ['admin-events'] }))}
                  className="text-xs px-2 py-1 rounded bg-gray-700 text-gray-300">Deactivate</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function AdminMatches() {
  const qc = useQueryClient()
  const { data: matches } = useQuery<Match[]>({
    queryKey: ['admin-matches'],
    queryFn: () => api.get('/admin/matches').then(r => r.data)
  })

  const cancelMatch = async (id: string) => {
    await api.delete(`/admin/matches/${id}/cancel`)
    qc.invalidateQueries({ queryKey: ['admin-matches'] })
  }

  return (
    <div className="bg-[var(--surface)] rounded-xl overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-800 text-gray-400 text-xs uppercase">
            <th className="py-2 pl-4 text-left">Mode</th>
            <th className="py-2 text-left">Status</th>
            <th className="py-2 text-left">Players</th>
            <th className="py-2 pr-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {matches?.map(m => (
            <tr key={m.id} className="border-t border-gray-700/50">
              <td className="py-2 pl-4">{m.mode === 'ONE_V_ONE' ? '1v1' : 'Draw'} {m.ranked ? '(R)' : '(U)'}</td>
              <td className="py-2 text-xs">
                <span className={`px-2 py-0.5 rounded-full ${m.status === 'IN_PROGRESS' ? 'bg-emerald-900 text-emerald-300' : m.status === 'LOBBY' ? 'bg-yellow-900 text-yellow-300' : 'bg-gray-700 text-gray-400'}`}>
                  {m.status}
                </span>
              </td>
              <td className="py-2 text-gray-400 text-xs">{m.players.map(p => p.displayName).join(', ')}</td>
              <td className="py-2 pr-4 text-right">
                {(m.status === 'LOBBY' || m.status === 'IN_PROGRESS') && (
                  <button onClick={() => cancelMatch(m.id)} className="text-xs px-2 py-1 rounded bg-red-900 text-red-300">Cancel</button>
                )}
              </td>
            </tr>
          ))}
          {!matches?.length && <tr><td colSpan={4} className="py-8 text-center text-gray-500">No matches</td></tr>}
        </tbody>
      </table>
    </div>
  )
}

function AdminTheme() {
  const { accentColor, textColor, logoLightUrl, logoDarkUrl, setTheme } = useThemeStore()
  const [accent, setAccent] = useState(accentColor)
  const [text, setText] = useState(textColor)
  const [logoLight, setLogoLight] = useState(logoLightUrl || '')
  const [logoDark, setLogoDark] = useState(logoDarkUrl || '')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  const save = async () => {
    setSaving(true)
    try {
      await api.put('/admin/theme', { accentColor: accent, textColor: text, logoLightUrl: logoLight, logoDarkUrl: logoDark })
      setTheme({ accentColor: accent, textColor: text, logoLightUrl: logoLight, logoDarkUrl: logoDark })
      setMsg('Theme saved!')
    } catch {
      setMsg('Save failed')
    } finally { setSaving(false) }
  }

  const revert = () => { setAccent('#059669'); setText('#ffffff'); setLogoLight(''); setLogoDark('') }

  return (
    <div className="space-y-4">
      <div className="bg-[var(--surface)] rounded-xl p-4 space-y-4">
        <h3 className="font-bold text-gray-300">🎨 Theme Editor</h3>

        {/* Preview */}
        <div className="rounded-lg p-3 flex items-center gap-3" style={{ backgroundColor: accent }}>
          <span className="font-bold" style={{ color: text }}>🎲 Emerald Circuit — Preview</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-400 block mb-1">Accent Color</label>
            <div className="flex gap-2">
              <input type="color" value={accent} onChange={e => setAccent(e.target.value)} className="w-10 h-10 rounded cursor-pointer bg-transparent border-0" />
              <input value={accent} onChange={e => setAccent(e.target.value)}
                className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-2 py-1 text-white text-sm focus:border-yellow-500 focus:outline-none" />
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Name Text Color</label>
            <div className="flex gap-2">
              <input type="color" value={text} onChange={e => setText(e.target.value)} className="w-10 h-10 rounded cursor-pointer bg-transparent border-0" />
              <input value={text} onChange={e => setText(e.target.value)}
                className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-2 py-1 text-white text-sm focus:border-yellow-500 focus:outline-none" />
            </div>
          </div>
        </div>

        <div>
          <label className="text-xs text-gray-400 block mb-1">Logo URL (Light theme)</label>
          <input value={logoLight} onChange={e => setLogoLight(e.target.value)} placeholder="https://..."
            className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:border-yellow-500 focus:outline-none" />
        </div>
        <div>
          <label className="text-xs text-gray-400 block mb-1">Logo URL (Dark theme)</label>
          <input value={logoDark} onChange={e => setLogoDark(e.target.value)} placeholder="https://..."
            className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:border-yellow-500 focus:outline-none" />
        </div>

        {msg && <p className="text-emerald-400 text-sm">{msg}</p>}

        <div className="flex gap-3">
          <button onClick={save} disabled={saving} className="flex-1 py-2 rounded-lg bg-yellow-600 text-white font-bold disabled:opacity-50">
            {saving ? 'Saving...' : 'Save & Publish'}
          </button>
          <button onClick={revert} className="px-4 py-2 rounded-lg bg-gray-700 text-gray-300">Revert</button>
        </div>
      </div>
    </div>
  )
}

interface ModEntry {
  id: string
  displayName: string
  playerNumber: string
  moderatorPermission?: Record<string, boolean>
}

function AdminModerators() {
  const qc = useQueryClient()
  const { data: mods } = useQuery<ModEntry[]>({
    queryKey: ['admin-mods'],
    queryFn: () => api.get('/admin/moderators').then(r => r.data)
  })

  const togglePerm = async (userId: string, perm: string, val: boolean) => {
    await api.put(`/admin/moderators/${userId}/permissions`, { [perm]: val })
    qc.invalidateQueries({ queryKey: ['admin-mods'] })
  }

  const perms = ['canCreateEvents', 'canMessagePlayers', 'canContactPlayers', 'canManageRegistrations']

  return (
    <div className="space-y-3">
      {mods?.map(mod => (
        <div key={mod.id} className="bg-[var(--surface)] rounded-xl p-4">
          <p className="font-bold mb-2">{mod.displayName} <span className="text-xs text-gray-400 font-mono">P#{mod.playerNumber}</span></p>
          <div className="grid grid-cols-2 gap-2">
            {perms.map(perm => (
              <label key={perm} className="flex items-center gap-2 text-sm text-gray-300">
                <input type="checkbox" checked={mod.moderatorPermission?.[perm] ?? false}
                  onChange={e => togglePerm(mod.id, perm, e.target.checked)} />
                <span className="text-xs">{perm.replace(/([A-Z])/g, ' $1').trim()}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      {!mods?.length && <p className="text-gray-500 text-sm p-4">No moderators found</p>}
    </div>
  )
}

interface AuditLog {
  id?: string
  createdAt: string
  action: string
  targetUser?: { displayName: string }
  reason?: string
}

function AdminAudit() {
  const { data: logs } = useQuery<AuditLog[]>({
    queryKey: ['admin-audit'],
    queryFn: () => api.get('/admin/audit').then(r => r.data)
  })

  return (
    <div className="bg-[var(--surface)] rounded-xl overflow-hidden">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-gray-800 text-gray-400 uppercase">
            <th className="py-2 pl-4 text-left">Time</th>
            <th className="py-2 text-left">Action</th>
            <th className="py-2 text-left">Target</th>
            <th className="py-2 pr-4 text-left">Reason</th>
          </tr>
        </thead>
        <tbody>
          {logs?.map((log, i) => (
            <tr key={log.id || i} className="border-t border-gray-700/50">
              <td className="py-2 pl-4 text-gray-500 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
              <td className="py-2 text-yellow-300 font-mono">{log.action}</td>
              <td className="py-2 text-gray-300">{log.targetUser?.displayName || '—'}</td>
              <td className="py-2 pr-4 text-gray-400">{log.reason || '—'}</td>
            </tr>
          ))}
          {!logs?.length && <tr><td colSpan={4} className="py-8 text-center text-gray-500">No audit logs</td></tr>}
        </tbody>
      </table>
    </div>
  )
}
