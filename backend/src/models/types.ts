export interface Tile {
  high: number;
  low: number;
}

export interface BoardState {
  tiles: PlacedTile[];
  openEnds: OpenEnd[];
  spinner: Tile | null;
  arms: {
    north: Tile[];
    south: Tile[];
    east: Tile[];
    west: Tile[];
  };
}

export interface PlacedTile {
  tile: Tile;
  end: 'east' | 'west' | 'north' | 'south' | 'center';
}

export interface OpenEnd {
  value: number;
  isDouble: boolean;
}

export interface GameState {
  tiles: Tile[];
  playerHands: Tile[][];
  boneyard: Tile[];
  board: BoardState;
  currentPlayerIndex: number;
  scores: number[];
  targetScore: number;
  spinner: Tile | null;
  arms: { north: Tile[]; south: Tile[]; east: Tile[]; west: Tile[] };
  openEnds: { value: number; isDouble: boolean }[];
  handNumber: number;
  phase: 'DEALING' | 'PLAYING' | 'HAND_OVER' | 'GAME_OVER';
  winnerId: string | null;
  playerIds: string[];
}

export interface JwtPayload {
  userId: string;
  role: string;
}
