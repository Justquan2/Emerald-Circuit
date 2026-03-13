export interface User {
  id: string
  playerNumber: string
  displayName: string
  email: string
  role: 'PLAYER' | 'MODERATOR' | 'MASTER_ADMIN'
  elo1v1: number
  eloDraw: number
  seasonPoints1v1: number
  seasonPointsDraw: number
  lifetimePoints1v1: number
  lifetimePointsDraw: number
  lifetimeWins1v1: number
  lifetimeLosses1v1: number
  discordHandle?: string
  moneyEarned: number
  tournamentWins: number
  specialEventWins: number
  suspended: boolean
  createdAt: string
}

export interface Tile {
  high: number
  low: number
  id: string
}

export interface Match {
  id: string
  mode: 'ONE_V_ONE' | 'DRAW'
  ranked: boolean
  status: 'LOBBY' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  targetScore: number
  turnTimerSecs: number
  gameState?: GameState
  winnerId?: string
  players: MatchPlayer[]
  createdAt: string
  eventId?: string
}

export interface MatchPlayer {
  id: string
  userId: string
  displayName: string
  seatIndex: number
  score: number
  placement?: number
  eloChange?: number
  tileCount?: number
  isReady: boolean
  timedOut: boolean
}

export interface GameState {
  playerHands: Tile[][]
  boneyardCount: number
  currentPlayerIndex: number
  scores: number[]
  targetScore: number
  spinner: Tile | null
  openEnds: { value: number; isDouble: boolean }[]
  handNumber: number
  phase: 'DEALING' | 'PLAYING' | 'HAND_OVER' | 'GAME_OVER'
  winnerId: string | null
  playerIds: string[]
  boardTiles: PlacedTile[]
  timerEndsAt?: string
}

export interface PlacedTile {
  tile: Tile
  arm: 'east' | 'west' | 'north' | 'south'
  position: number
}

export interface Season {
  id: string
  name: string
  status: 'PENDING' | 'ACTIVE' | 'ENDED'
  mode: 'ONE_V_ONE' | 'DRAW'
  createdAt: string
  startedAt?: string
  endedAt?: string
}

export interface SeasonStanding {
  rank: number
  userId: string
  displayName: string
  playerNumber: string
  elo: number
  points: number
  wins: number
  placement1st: number
}

export interface Event {
  id: string
  name: string
  type: 'TOURNAMENT' | 'SPECIAL_EVENT'
  mode: 'ONE_V_ONE' | 'DRAW'
  status: 'UPCOMING' | 'ACTIVE' | 'ENDED'
  fieldSize?: number
  prizeAmount?: number
  eventPoints?: number
  requiresRegistration: boolean
  forcedTargetScore?: number
  createdAt: string
}

export interface AppTheme {
  accentColor: string
  textColor: string
  logoLightUrl?: string
  logoDarkUrl?: string
}
