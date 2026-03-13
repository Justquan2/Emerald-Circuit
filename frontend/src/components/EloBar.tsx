function getEloTier(elo: number): { label: string; color: string } {
  if (elo >= 2000) return { label: 'Diamond', color: 'text-cyan-300' }
  if (elo >= 1800) return { label: 'Platinum', color: 'text-purple-300' }
  if (elo >= 1600) return { label: 'Gold', color: 'text-yellow-400' }
  if (elo >= 1400) return { label: 'Silver', color: 'text-gray-300' }
  if (elo >= 1200) return { label: 'Bronze', color: 'text-amber-600' }
  return { label: 'Iron', color: 'text-gray-500' }
}

export default function EloBar({ elo, mode }: { elo: number; mode: '1v1' | 'Draw' }) {
  const { label, color } = getEloTier(elo)
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-400">{mode}</span>
      <span className={`font-bold text-sm ${color}`}>{Math.round(elo)}</span>
      <span className={`text-xs ${color}`}>{label}</span>
    </div>
  )
}
