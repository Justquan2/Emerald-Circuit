import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import { useAuthStore } from '../store/authStore'
import EloBar from '../components/EloBar'
import { Match, Event } from '../types'

export default function HomePage() {
  const user = useAuthStore(s => s.user)
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const [targetScore, setTargetScore] = useState(250)
  const [timerSecs, setTimerSecs] = useState(60)

  const { data: recentMatches } = useQuery<Match[]>({
    queryKey: ['my-matches'],
    queryFn: () => api.get('/matches/my').then(r => r.data)
  })

  const { data: activeEvents } = useQuery<Event[]>({
    queryKey: ['active-events'],
    queryFn: () => api.get('/events/active').then(r => r.data)
  })

  const createMatch = async (mode: 'ONE_V_ONE' | 'DRAW', ranked: boolean, seats: number) => {
    setCreating(true)
    try {
      const { data } = await api.post('/matches/create', { mode, ranked, targetScore, turnTimerSecs: timerSecs, seats })
      navigate(`/lobby/${data.id}`)
    } catch (e) {
      console.error(e)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="p-4 max-w-2xl mx-auto space-y-6">
      {/* Welcome */}
      <div className="bg-[var(--surface)] rounded-xl p-4">
        <h2 className="font-bold text-lg">{user?.displayName}</h2>
        <p className="text-sm text-gray-400 font-mono mb-2">P#{user?.playerNumber}</p>
        <div className="flex gap-6">
          <EloBar elo={user?.elo1v1 ?? 1200} mode="1v1" />
          <EloBar elo={user?.eloDraw ?? 1200} mode="Draw" />
        </div>
      </div>

      {/* Active event banner */}
      {activeEvents && activeEvents.length > 0 && (
        <div className="bg-emerald-900/50 border border-emerald-600 rounded-xl p-3 flex items-center gap-3">
          <span className="text-xl">🏆</span>
          <div>
            <p className="text-sm font-bold text-emerald-300">{activeEvents[0].name} — Active!</p>
            <p className="text-xs text-gray-400">Opt in when creating a match</p>
          </div>
        </div>
      )}

      {/* Game settings */}
      <div className="bg-[var(--surface)] rounded-xl p-4 space-y-3">
        <h3 className="font-bold text-gray-300">Game Settings</h3>
        <div className="flex items-center gap-4 flex-wrap">
          <label className="text-sm text-gray-400">Target Score:
            <select value={targetScore} onChange={e => setTargetScore(+e.target.value)}
              className="ml-2 bg-gray-800 rounded px-2 py-1 text-white border border-gray-600">
              {[100,125,150,175,200,225,250,275,300,325,350,375,400,425,450,475,500].map(v =>
                <option key={v} value={v}>{v}</option>
              )}
            </select>
          </label>
          <label className="text-sm text-gray-400">Turn Timer:
            <select value={timerSecs} onChange={e => setTimerSecs(+e.target.value)}
              className="ml-2 bg-gray-800 rounded px-2 py-1 text-white border border-gray-600">
              {[15,20,30,45,60,90,120].map(v =>
                <option key={v} value={v}>{v}s</option>
              )}
            </select>
          </label>
        </div>
      </div>

      {/* Match creation */}
      <div className="grid grid-cols-1 gap-4">
        <div className="bg-[var(--surface)] rounded-xl p-4">
          <h3 className="font-bold text-gray-300 mb-3">⚔️ 1v1 Match</h3>
          <div className="flex gap-3">
            <button onClick={() => createMatch('ONE_V_ONE', true, 2)} disabled={creating}
              className="flex-1 py-3 rounded-lg font-bold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}>
              Ranked
            </button>
            <button onClick={() => createMatch('ONE_V_ONE', false, 2)} disabled={creating}
              className="flex-1 py-3 rounded-lg font-bold bg-gray-700 text-gray-200 disabled:opacity-50">
              Unranked
            </button>
          </div>
        </div>
        <div className="bg-[var(--surface)] rounded-xl p-4">
          <h3 className="font-bold text-gray-300 mb-1">🃏 Draw Mode <span className="text-xs text-emerald-400 font-normal">Always Ranked</span></h3>
          <div className="flex gap-3">
            <button onClick={() => createMatch('DRAW', true, 3)} disabled={creating}
              className="flex-1 py-3 rounded-lg font-bold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}>
              3 Players
            </button>
            <button onClick={() => createMatch('DRAW', true, 4)} disabled={creating}
              className="flex-1 py-3 rounded-lg font-bold text-white disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}>
              4 Players
            </button>
          </div>
        </div>
      </div>

      {/* Recent matches */}
      <div className="bg-[var(--surface)] rounded-xl p-4">
        <h3 className="font-bold text-gray-300 mb-3">Recent Matches</h3>
        {!recentMatches?.length
          ? <p className="text-gray-500 text-sm">No matches yet</p>
          : <ul className="space-y-2">
              {recentMatches.slice(0, 5).map(m => {
                const me = m.players.find(p => p.userId === user?.id)
                const won = m.winnerId === user?.id
                return (
                  <li key={m.id} className="flex items-center justify-between text-sm">
                    <span className={`font-bold ${won ? 'text-emerald-400' : 'text-red-400'}`}>{won ? 'W' : 'L'}</span>
                    <span className="text-gray-400">{m.mode === 'ONE_V_ONE' ? '1v1' : 'Draw'} {m.ranked ? '(R)' : '(U)'}</span>
                    <span className="text-gray-300">{me?.score ?? 0} pts</span>
                    {me?.eloChange != null && (
                      <span className={me.eloChange >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                        {me.eloChange >= 0 ? '+' : ''}{Math.round(me.eloChange)} Elo
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
        }
      </div>
    </div>
  )
}
