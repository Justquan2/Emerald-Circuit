import { useEffect } from 'react'
import { usePresenceStore } from '../store/presenceStore'
import { getSocket } from '../lib/socket'
import { useAuthStore } from '../store/authStore'
import { Link } from 'react-router-dom'

const statusColors: Record<string, string> = { online: 'bg-green-400', in_lobby: 'bg-yellow-400', in_game: 'bg-blue-400' }
const statusLabels: Record<string, string> = { online: 'Online', in_lobby: 'In Lobby', in_game: 'In Game' }

export default function OnlinePlayersPanel() {
  const players = usePresenceStore(s => s.players)
  const { setPlayers, updatePlayer, removePlayer } = usePresenceStore()
  const myId = useAuthStore(s => s.user?.id)

  useEffect(() => {
    const socket = getSocket()
    socket.on('presence_list', setPlayers)
    socket.on('presence_update', updatePlayer)
    socket.on('presence_leave', ({ userId }: { userId: string }) => removePlayer(userId))
    socket.emit('get_presence')
    return () => {
      socket.off('presence_list')
      socket.off('presence_update')
      socket.off('presence_leave')
    }
  }, [setPlayers, updatePlayer, removePlayer])

  const others = players.filter(p => p.userId !== myId)

  return (
    <div className="p-4">
      <h3 className="text-sm font-bold text-gray-300 mb-3 uppercase tracking-wider">
        Online Players ({others.length})
      </h3>
      {others.length === 0 && <p className="text-xs text-gray-500">No other players online</p>}
      <ul className="space-y-2">
        {others.map(p => (
          <li key={p.userId} className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${statusColors[p.status] ?? 'bg-gray-400'} flex-shrink-0`} />
            <Link to={`/profile/${encodeURIComponent(p.displayName)}`} className="text-sm text-gray-200 hover:text-emerald-400 truncate flex-1">
              {p.displayName}
            </Link>
            <span className="text-xs text-gray-500">{statusLabels[p.status] ?? p.status}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
