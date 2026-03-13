import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import api from '../lib/api'
import { Event } from '../types'

export default function EventsPage() {
  const [registering, setRegistering] = useState<string | null>(null)
  const [msg, setMsg] = useState('')

  const { data: events, refetch } = useQuery<Event[]>({
    queryKey: ['all-events'],
    queryFn: () => api.get('/events/active').then(r => r.data)
  })

  const register = async (eventId: string) => {
    setRegistering(eventId)
    try {
      await api.post(`/events/${eventId}/register`)
      setMsg('Registered!')
      refetch()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } }
      setMsg(err.response?.data?.error || 'Registration failed')
    } finally { setRegistering(null) }
  }

  return (
    <div className="p-4 max-w-2xl mx-auto space-y-4">
      <h1 className="text-xl font-bold">🎯 Events</h1>
      {msg && <div className="bg-emerald-900/50 text-emerald-300 rounded-lg p-3 text-sm">{msg}</div>}
      {!events?.length && <p className="text-gray-500 text-sm p-4">No active events right now.</p>}
      {events?.map(ev => (
        <div key={ev.id} className="bg-[var(--surface)] rounded-xl p-4 space-y-3">
          <div className="flex justify-between items-start">
            <div>
              <h3 className="font-bold text-gray-100">{ev.name}</h3>
              <p className="text-xs text-gray-400">{ev.type} · {ev.mode === 'ONE_V_ONE' ? '1v1' : 'Draw'}</p>
            </div>
            <span className={`text-xs px-2 py-1 rounded-full ${ev.status === 'ACTIVE' ? 'bg-emerald-700 text-emerald-200' : 'bg-gray-700 text-gray-400'}`}>
              {ev.status}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {ev.prizeAmount != null && <div><span className="text-gray-400">Prize: </span><span className="text-green-400 font-bold">${ev.prizeAmount.toLocaleString()}</span></div>}
            {ev.fieldSize != null && <div><span className="text-gray-400">Field: </span><span>{ev.fieldSize} players</span></div>}
            {ev.eventPoints != null && <div><span className="text-gray-400">Points: </span><span className="text-yellow-400">{ev.eventPoints}</span></div>}
            {ev.forcedTargetScore != null && <div><span className="text-gray-400">Target: </span><span>{ev.forcedTargetScore}</span></div>}
          </div>
          {ev.requiresRegistration && ev.status === 'ACTIVE' && (
            <button onClick={() => register(ev.id)} disabled={registering === ev.id}
              className="w-full py-2 rounded-lg text-white text-sm font-bold disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}>
              {registering === ev.id ? 'Registering...' : 'Register'}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
