import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'
import EloBar from '../components/EloBar'
import { User } from '../types'

export default function ProfilePage() {
  const { identifier } = useParams<{ identifier: string }>()
  const { data: profile, isLoading } = useQuery<User>({
    queryKey: ['profile', identifier],
    queryFn: () => api.get(`/users/profile/${identifier}`).then(r => r.data)
  })

  if (isLoading) return <div className="p-8 text-center text-gray-400">Loading profile...</div>
  if (!profile) return <div className="p-8 text-center text-red-400">Player not found</div>

  return (
    <div className="p-4 max-w-lg mx-auto space-y-4">
      <div className="bg-[var(--surface)] rounded-xl p-6">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-16 h-16 rounded-full bg-emerald-900 flex items-center justify-center text-2xl font-bold text-emerald-400">
            {profile.displayName[0].toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-bold">{profile.displayName}</h2>
            <p className="text-sm text-gray-400 font-mono">P#{profile.playerNumber}</p>
            {profile.discordHandle && <p className="text-xs text-blue-400">Discord: {profile.discordHandle}</p>}
          </div>
        </div>
        <div className="space-y-2">
          <EloBar elo={profile.elo1v1} mode="1v1" />
          <EloBar elo={profile.eloDraw} mode="Draw" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {[
          { label: '1v1 Wins', value: profile.lifetimeWins1v1 },
          { label: '1v1 Losses', value: profile.lifetimeLosses1v1 },
          { label: 'Tournament Wins', value: profile.tournamentWins },
          { label: 'Special Event Wins', value: profile.specialEventWins },
          { label: 'Lifetime 1v1 Pts', value: profile.lifetimePoints1v1 },
          { label: 'Lifetime Draw Pts', value: profile.lifetimePointsDraw },
          { label: 'Money Earned', value: `$${profile.moneyEarned.toFixed(2)}` },
          { label: 'Member Since', value: new Date(profile.createdAt).toLocaleDateString() },
        ].map(({ label, value }) => (
          <div key={label} className="bg-[var(--surface)] rounded-xl p-3">
            <p className="text-xs text-gray-400">{label}</p>
            <p className="font-bold text-gray-100">{value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
