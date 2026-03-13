import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import { SeasonStanding } from '../types'
import { Link } from 'react-router-dom'

export default function LeaderboardPage() {
  const [mode, setMode] = useState<'ONE_V_ONE' | 'DRAW'>('ONE_V_ONE')

  const { data: standings, isLoading } = useQuery<SeasonStanding[]>({
    queryKey: ['elo-leaderboard', mode],
    queryFn: () => api.get(`/leaderboard/elo?mode=${mode}`).then(r => r.data)
  })

  return (
    <div className="p-4 max-w-2xl mx-auto space-y-4">
      <h1 className="text-xl font-bold">🏆 Leaderboard</h1>
      <div className="flex gap-2">
        {(['ONE_V_ONE', 'DRAW'] as const).map(m => (
          <button key={m} onClick={() => setMode(m)}
            className={`flex-1 py-2 rounded-lg text-sm font-bold ${mode === m ? 'text-white' : 'bg-gray-800 text-gray-400'}`}
            style={mode === m ? { backgroundColor: 'var(--accent)' } : {}}>
            {m === 'ONE_V_ONE' ? '⚔️ 1v1' : '🃏 Draw'}
          </button>
        ))}
      </div>
      {isLoading ? (
        <div className="text-center text-gray-400 py-8">Loading...</div>
      ) : (
        <div className="bg-[var(--surface)] rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-800 text-gray-400 text-xs uppercase">
                <th className="py-2 pl-4 text-left">#</th>
                <th className="py-2 text-left">Player</th>
                <th className="py-2 text-right pr-4">Elo</th>
              </tr>
            </thead>
            <tbody>
              {standings?.map((s, i) => (
                <tr key={s.userId} className={`border-t border-gray-700/50 ${i < 3 ? 'bg-emerald-900/20' : ''}`}>
                  <td className="py-3 pl-4 font-bold text-gray-300">
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}
                  </td>
                  <td className="py-3">
                    <Link to={`/profile/${s.playerNumber}`} className="hover:text-emerald-400">
                      <span className="text-gray-100">{s.displayName}</span>
                      <span className="text-gray-500 text-xs ml-2 font-mono">P#{s.playerNumber}</span>
                    </Link>
                  </td>
                  <td className="py-3 pr-4 text-right font-mono font-bold text-emerald-400">{Math.round(s.elo)}</td>
                </tr>
              ))}
              {!standings?.length && (
                <tr><td colSpan={3} className="py-8 text-center text-gray-500">No data yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
