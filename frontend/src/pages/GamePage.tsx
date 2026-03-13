import { useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { GameState } from '../types'
import DominoTile from '../components/DominoTile'
import { getSocket } from '../lib/socket'

export default function GamePage() {
  const { matchId } = useParams<{ matchId: string }>()
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [selectedTileIdx, setSelectedTileIdx] = useState<number | null>(null)
  const [selectedEnd, setSelectedEnd] = useState<string | null>(null)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    api.get(`/matches/${matchId}`).then(r => {
      if (r.data.gameState) setGameState(r.data.gameState)
    })

    const socket = getSocket()
    socket.emit('join_match', { matchId })
    socket.on('game_state', (state: GameState) => { setGameState(state); setSelectedTileIdx(null) })
    socket.on('game_over', (state: GameState) => {
      setGameState(state)
      setTimeout(() => navigate('/'), 5000)
    })
    socket.on('player_timeout', ({ userId, displayName }: { userId: string; displayName: string }) => {
      setMessage(`⏱ ${userId === user?.id ? 'You' : displayName} timed out!`)
    })
    socket.on('score_update', (state: GameState) => setGameState(state))

    return () => {
      socket.off('game_state')
      socket.off('game_over')
      socket.off('player_timeout')
      socket.off('score_update')
    }
  }, [matchId, navigate, user?.id])

  // Turn timer countdown
  useEffect(() => {
    if (!gameState?.timerEndsAt) { setTimeLeft(null); return }
    const update = () => {
      const remaining = Math.max(0, Math.ceil((new Date(gameState.timerEndsAt!).getTime() - Date.now()) / 1000))
      setTimeLeft(remaining)
    }
    update()
    const interval = setInterval(update, 500)
    return () => clearInterval(interval)
  }, [gameState?.timerEndsAt])

  const myIdx = gameState?.playerIds.indexOf(user?.id ?? '') ?? -1
  const myHand = myIdx >= 0 ? (gameState?.playerHands[myIdx] ?? []) : []
  const isMyTurn = gameState?.currentPlayerIndex === myIdx && gameState?.phase === 'PLAYING'

  const playTile = useCallback(async () => {
    if (selectedTileIdx === null || !selectedEnd) return
    try {
      await api.post(`/matches/${matchId}/play`, { tileIndex: selectedTileIdx, end: selectedEnd })
      setSelectedTileIdx(null); setSelectedEnd(null)
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } }
      setMessage(err.response?.data?.error || 'Invalid play')
    }
  }, [matchId, selectedTileIdx, selectedEnd])

  const drawTile = async () => {
    try { await api.post(`/matches/${matchId}/draw`) }
    catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } }
      setMessage(err.response?.data?.error || 'Cannot draw')
    }
  }

  const passTurn = async () => {
    try { await api.post(`/matches/${matchId}/pass`) }
    catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } }
      setMessage(err.response?.data?.error || 'Cannot pass')
    }
  }

  if (!gameState) {
    return <div className="flex items-center justify-center h-full text-gray-400 p-8">Loading game...</div>
  }

  if (gameState.phase === 'GAME_OVER') {
    return (
      <div className="flex flex-col items-center justify-center p-8 space-y-4">
        <div className="text-4xl">{gameState.winnerId === user?.id ? '🏆' : '😔'}</div>
        <h2 className="text-2xl font-bold">
          {gameState.winnerId === user?.id ? 'You Win!' : 'Game Over'}
        </h2>
        <div className="bg-[var(--surface)] rounded-xl p-4 w-full max-w-sm space-y-2">
          {gameState.playerIds.map((pid, i) => (
            <div key={pid} className="flex justify-between">
              <span className={pid === user?.id ? 'text-emerald-400 font-bold' : 'text-gray-300'}>
                {pid === user?.id ? 'You' : `Player ${i + 1}`}
              </span>
              <span className="font-mono">{gameState.scores[i]}</span>
            </div>
          ))}
        </div>
        <p className="text-gray-400 text-sm">Returning to home...</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full max-h-screen overflow-hidden">
      {/* Score bar */}
      <div className="bg-[var(--surface)] px-4 py-2 flex items-center justify-between shrink-0">
        <div className="flex gap-4">
          {gameState.playerIds.map((pid, i) => (
            <div key={pid} className={`text-sm ${i === gameState.currentPlayerIndex ? 'text-emerald-400 font-bold' : 'text-gray-400'}`}>
              {pid === user?.id ? 'You' : `P${i + 1}`}: {gameState.scores[i]}
            </div>
          ))}
        </div>
        {timeLeft !== null && (
          <div className={`font-mono font-bold ${timeLeft <= 10 ? 'text-red-400' : 'text-gray-300'}`}>
            ⏱ {timeLeft}s
          </div>
        )}
        <div className="text-xs text-gray-400">🃏 {gameState.boneyardCount}</div>
      </div>

      {/* Turn indicator */}
      {isMyTurn && (
        <div className="bg-emerald-900/50 text-emerald-300 text-center text-sm py-1 shrink-0">
          Your turn!
        </div>
      )}

      {/* Message toast */}
      {message && (
        <div className="bg-red-900/60 text-red-300 text-center text-sm py-1 shrink-0">
          {message}
          <button onClick={() => setMessage('')} className="ml-2 text-red-400">✕</button>
        </div>
      )}

      {/* Board */}
      <div className="flex-1 overflow-auto p-4 relative">
        <div className="min-h-[200px] flex flex-col items-center justify-center">
          {/* Open ends display */}
          {gameState.openEnds.length > 0 && (
            <div className="bg-[var(--surface)] rounded-xl p-3 mb-4 text-center">
              <p className="text-xs text-gray-400 mb-1">Open Ends</p>
              <div className="flex gap-3 justify-center">
                {gameState.openEnds.map((end, i) => (
                  <div key={i} className="bg-gray-800 rounded px-3 py-1">
                    <span className="font-bold text-emerald-400">{end.value}</span>
                    {end.isDouble && <span className="text-xs text-yellow-400 ml-1">×2</span>}
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Total: {gameState.openEnds.reduce((s, e) => s + (e.isDouble ? e.value * 2 : e.value), 0)}
              </p>
            </div>
          )}

          {/* Board tiles */}
          <div className="flex flex-wrap gap-1 justify-center max-w-full">
            {gameState.boardTiles?.map((pt, i) => (
              <DominoTile key={i} high={pt.tile.high} low={pt.tile.low} small horizontal={pt.arm === 'east' || pt.arm === 'west'} />
            ))}
          </div>

          {gameState.boardTiles?.length === 0 && (
            <div className="text-gray-600 text-sm">Board is empty — first player to play starts</div>
          )}
        </div>
      </div>

      {/* End selector (when tile is selected) */}
      {isMyTurn && selectedTileIdx !== null && gameState.openEnds.length > 0 && (
        <div className="bg-gray-900 px-4 py-2 shrink-0">
          <p className="text-xs text-gray-400 mb-2">Select where to play:</p>
          <div className="flex gap-2 flex-wrap">
            {gameState.openEnds.map((end, i) => {
              const endName = i === 0 ? 'west' : i === 1 ? 'east' : i === 2 ? 'north' : 'south'
              return (
                <button key={i}
                  onClick={() => setSelectedEnd(endName)}
                  className={`px-3 py-1 rounded text-sm font-bold ${selectedEnd === endName ? 'bg-emerald-600 text-white' : 'bg-gray-700 text-gray-300'}`}>
                  {endName} ({end.value}{end.isDouble ? '×2' : ''})
                </button>
              )
            })}
            {selectedEnd && (
              <button onClick={playTile} className="px-4 py-1 rounded text-sm font-bold bg-emerald-600 text-white">
                Play ✓
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hand */}
      <div className="bg-gray-900 px-4 py-3 shrink-0">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {myHand.map((tile, i) => (
            <DominoTile
              key={tile.id || i}
              high={tile.high} low={tile.low}
              selected={selectedTileIdx === i}
              playable={isMyTurn}
              onClick={() => {
                if (!isMyTurn) return
                setSelectedTileIdx(i === selectedTileIdx ? null : i)
                setSelectedEnd(null)
              }}
            />
          ))}
          {myHand.length === 0 && <p className="text-gray-500 text-sm py-4">No tiles in hand</p>}
        </div>

        {/* Action buttons */}
        {isMyTurn && (
          <div className="flex gap-2 mt-2">
            {selectedTileIdx !== null && gameState.openEnds.length === 0 && (
              <button onClick={playTile} className="flex-1 py-2 rounded-lg text-white font-bold text-sm"
                style={{ backgroundColor: 'var(--accent)' }}>
                Play Tile
              </button>
            )}
            <button onClick={drawTile} className="flex-1 py-2 rounded-lg bg-gray-700 text-gray-200 font-bold text-sm">
              Draw ({gameState.boneyardCount})
            </button>
            <button onClick={passTurn} className="flex-1 py-2 rounded-lg bg-gray-800 text-gray-300 font-bold text-sm">
              Pass
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
