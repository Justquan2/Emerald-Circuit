import { create } from 'zustand'

export type PresenceStatus = 'online' | 'in_lobby' | 'in_game'

interface PresenceEntry {
  userId: string
  displayName: string
  status: PresenceStatus
}

interface PresenceState {
  players: PresenceEntry[]
  setPlayers: (players: PresenceEntry[]) => void
  updatePlayer: (entry: PresenceEntry) => void
  removePlayer: (userId: string) => void
}

export const usePresenceStore = create<PresenceState>((set) => ({
  players: [],
  setPlayers: (players) => set({ players }),
  updatePlayer: (entry) =>
    set((s) => {
      const existing = s.players.find((p) => p.userId === entry.userId)
      if (existing) return { players: s.players.map((p) => (p.userId === entry.userId ? entry : p)) }
      return { players: [...s.players, entry] }
    }),
  removePlayer: (userId) => set((s) => ({ players: s.players.filter((p) => p.userId !== userId) }))
}))
