import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { Match } from '../types'
import { getSocket } from '../lib/socket'

export default function LobbyPage() {
  const { matchId } = useParams<{ matchId: string }>()
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)
  const [inviteInput, setInviteInput] = useState('')
  const [inviting, setInviting] = useState(false)
  const [error, setError] = useState('')

  const { data: match, refetch } = useQuery<Match>({
    queryKey: ['match', matchId],
    queryFn: () => api.get(`/matches/${matchId}`).then(r => r.data),
    refetchInterval: 3000
  })

  useEffect(() => {
    const socket = getSocket()
    socket.emit('join_match', { matchId })
    socket.on('match_update', () => refetch())
    socket.on('game_started', () => navigate(`/game/${matchId}`))
    return () => {
      socket.off('match_update')
      socket.off('game_started')
    }
  }, [matchId, navigate, refetch])

  const invite = async () => {
    if (!inviteInput.trim()) return
    setInviting(true)
    setError('')
    try {
      await api.post(`/matches/${matchId}/invite`, { identifier: inviteInput })
      setInviteInput(''); refetch()
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } }
      setError(err.response?.data?.error || 'Invite failed')
    } finally {
      setInviting(false)
    }
  }

  const markReady = () => api.post(`/matches/${matchId}/ready`).then(() => refetch())
  const startGame = () => api.post(`/matches/${matchId}/start`).then(() => navigate(`/game/${matchId}`))

  const me = match?.players.find(p => p.userId === user?.id)
  const allReady = match?.players.every(p => p.isReady)
  const neededPlayers = match?.mode === 'ONE_V_ONE' ? 2 : (match?.players.length ?? 0) >= 3 ? match!.players.length : 3
  const hasEnoughPlayers = (match?.players.length ?? 0) >= neededPlayers
  const isHost = match?.players[0]?.userId === user?.id

  return (
    <div className="p-4 max-w-md mx-auto space-y-4">
      <div className="bg-[var(--surface)] rounded-xl p-4">
        <h2 className="font-bold text-lg mb-1">
          {match?.mode === 'ONE_V_ONE' ? '⚔️ 1v1' : '🃏 Draw'} Lobby
        </h2>
        <p className="text-sm text-gray-400">
          {match?.ranked ? '🏅 Ranked' : 'Casual'} · {match?.targetScore} pts · {match?.turnTimerSecs}s timer
        </p>
      </div>

      <div className="bg-[var(--surface)] rounded-xl p-4 space-y-2">
        <h3 className="font-bold text-gray-300">Players ({match?.players.length ?? 0}/{neededPlayers})</h3>
        {match?.players.map(p => (
          <div key={p.id} className="flex items-center justify-between">
            <span className="text-gray-200">{p.displayName} {p.userId === user?.id && '(You)'}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${p.isReady ? 'bg-emerald-700 text-emerald-200' : 'bg-gray-700 text-gray-400'}`}>
              {p.isReady ? 'Ready' : 'Not ready'}
            </span>
          </div>
        ))}
      </div>

      {/* Invite */}
      <div className="bg-[var(--surface)] rounded-xl p-4">
        <h3 className="font-bold text-gray-300 mb-2">Invite Player</h3>
        <div className="flex gap-2">
          <input value={inviteInput} onChange={e => setInviteInput(e.target.value)}
            placeholder="Player# or display name"
            className="flex-1 bg-gray-800 rounded-lg px-3 py-2 text-white border border-gray-600 text-sm focus:border-emerald-500 focus:outline-none" />
          <button onClick={invite} disabled={inviting}
            className="px-4 py-2 rounded-lg text-white text-sm font-bold disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}>
            Invite
          </button>
        </div>
        {error && <p className="text-red-400 text-xs mt-1">{error}</p>}
      </div>

      <div className="flex gap-3">
        {!me?.isReady && (
          <button onClick={markReady} className="flex-1 py-3 rounded-xl bg-emerald-700 text-white font-bold">
            ✓ Ready
          </button>
        )}
        {isHost && allReady && hasEnoughPlayers && (
          <button onClick={startGame} className="flex-1 py-3 rounded-xl text-white font-bold"
            style={{ backgroundColor: 'var(--accent)' }}>
            Start Game
          </button>
        )}
      </div>
    </div>
  )
}
