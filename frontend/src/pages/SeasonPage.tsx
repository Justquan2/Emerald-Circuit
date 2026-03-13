import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import { Season, SeasonStanding } from '../types'
import { useState } from 'react'
import { Link } from 'react-router-dom'

export default function SeasonPage() {
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null)

  const { data: seasons } = useQuery<Season[]>({
    queryKey: ['seasons'],
    queryFn: () => api.get('/seasons').then(r => r.data)
  })

  const activeSeason = seasons?.find(s => s.status === 'ACTIVE')
  const seasonId = selectedSeason || activeSeason?.id

  const { data: standings } = useQuery<SeasonStanding[]>({
    queryKey: ['season-standings', seasonId],
    queryFn: () => api.get(`/leaderboard/season?seasonId=${seasonId}`).then(r => r.data),
    enabled: !!seasonId
  })

  const currentSeason = seasons?.find(s => s.id === seasonId)

  return (
    <div className="p-4 max-w-2xl mx-auto space-y-4">
      <h1 className="text-xl font-bold">📅 Seasons</h1>

      {seasons && seasons.length > 0 && (
        <select value={seasonId || ''} onChange={e => setSelectedSeason(e.target.value)}
          className="w-full bg-[var(--surface)] border border-gray-700 rounded-lg px-3 py-2 text-white">
          {seasons.map(s => (
            <option key={s.id} value={s.id}>
              {s.name} — {s.mode === 'ONE_V_ONE' ? '1v1' : 'Draw'} [{s.status}]
            </option>
          ))}
        </select>
      )}

      {currentSeason && (
        <div className={`rounded-xl p-4 ${currentSeason.status === 'ACTIVE' ? 'bg-emerald-900/40 border border-emerald-700' : 'bg-[var(--surface)]'}`}>
          <div className="flex justify-between items-center">
            <h2 className="font-bold">{currentSeason.name}</h2>
            <span className={`text-xs px-2 py-1 rounded-full ${currentSeason.status === 'ACTIVE' ? 'bg-emerald-700 text-emerald-200' : currentSeason.status === 'ENDED' ? 'bg-gray-700 text-gray-400' : 'bg-yellow-900 text-yellow-300'}`}>
              {currentSeason.status}
            </span>
          </div>
          <p className="text-sm text-gray-400">{currentSeason.mode === 'ONE_V_ONE' ? '1v1 Ranked Wins' : 'Draw Placement Points'}</p>
        </div>
      )}

      {standings && (
        <div className="bg-[var(--surface)] rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-800 text-gray-400 text-xs uppercase">
                <th className="py-2 pl-4 text-left">#</th>
                <th className="py-2 text-left">Player</th>
                <th className="py-2 text-right">Points</th>
                <th className="py-2 pr-4 text-right">Wins</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((s, i) => (
                <tr key={s.userId} className="border-t border-gray-700/50">
                  <td className="py-3 pl-4 font-bold text-gray-300">{i + 1}</td>
                  <td className="py-3">
                    <Link to={`/profile/${s.playerNumber}`} className="hover:text-emerald-400 text-gray-100">{s.displayName}</Link>
                  </td>
                  <td className="py-3 text-right font-mono font-bold text-emerald-400">{s.points}</td>
                  <td className="py-3 pr-4 text-right text-gray-300">{s.wins}</td>
                </tr>
              ))}
              {!standings.length && (
                <tr><td colSpan={4} className="py-8 text-center text-gray-500">No standings yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
