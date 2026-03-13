import { Tile, BoardState, GameState } from '../models/types';

export function generateTiles(): Tile[] {
  const tiles: Tile[] = [];
  for (let high = 0; high <= 6; high++) {
    for (let low = 0; low <= high; low++) {
      tiles.push({ high, low });
    }
  }
  return tiles;
}

export function shuffle(tiles: Tile[]): Tile[] {
  const arr = [...tiles];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function dealHands(tiles: Tile[], numPlayers: number): { hands: Tile[][], boneyard: Tile[] } {
  const shuffled = shuffle(tiles);
  const hands: Tile[][] = [];
  let idx = 0;
  for (let p = 0; p < numPlayers; p++) {
    hands.push(shuffled.slice(idx, idx + 7));
    idx += 7;
  }
  return { hands, boneyard: shuffled.slice(idx) };
}

export function determineFirstPlayer(hands: Tile[][]): number {
  let bestDouble = -1;
  let bestDoublePlayer = -1;
  for (let p = 0; p < hands.length; p++) {
    for (const tile of hands[p]) {
      if (tile.high === tile.low && tile.high > bestDouble) {
        bestDouble = tile.high;
        bestDoublePlayer = p;
      }
    }
  }
  if (bestDoublePlayer !== -1) return bestDoublePlayer;

  let bestPips = -1;
  let bestPlayer = 0;
  for (let p = 0; p < hands.length; p++) {
    const pips = hands[p].reduce((sum, t) => sum + t.high + t.low, 0);
    if (pips > bestPips) {
      bestPips = pips;
      bestPlayer = p;
    }
  }
  return bestPlayer;
}

export function isValidPlay(tile: Tile, end: 'east' | 'west' | 'north' | 'south', boardState: BoardState): boolean {
  if (boardState.tiles.length === 0) return true;

  const openEnd = getOpenEndForDirection(end, boardState);
  if (openEnd === null) return false;

  return tile.high === openEnd || tile.low === openEnd;
}

function getOpenEndForDirection(end: 'east' | 'west' | 'north' | 'south', boardState: BoardState): number | null {
  if (boardState.openEnds.length === 0) return null;

  if (boardState.spinner === null) {
    if (end === 'east') return boardState.openEnds[0]?.value ?? null;
    if (end === 'west') return boardState.openEnds[1]?.value ?? null;
    return null;
  }

  const dirMap: Record<string, number> = { east: 0, west: 1, north: 2, south: 3 };
  const idx = dirMap[end];
  return boardState.openEnds[idx]?.value ?? null;
}

export function applyPlay(boardState: BoardState, tile: Tile, end: 'east' | 'west' | 'north' | 'south'): BoardState {
  const newBoard: BoardState = JSON.parse(JSON.stringify(boardState)) as BoardState;

  newBoard.tiles.push({ tile, end });
  newBoard.arms[end].push(tile);

  const isDouble = tile.high === tile.low;

  if (isDouble && newBoard.spinner === null) {
    newBoard.spinner = tile;
    newBoard.openEnds = [
      { value: tile.high, isDouble: false },
      { value: tile.high, isDouble: false },
      { value: tile.high, isDouble: true },
      { value: tile.high, isDouble: true },
    ];
  } else {
    const openEndValue = getOpenEndForDirection(end, boardState);
    const connectingPip = tile.high === openEndValue ? tile.high : tile.low;
    const newOpenPip = connectingPip === tile.high ? tile.low : tile.high;

    const dirMap: Record<string, number> = { east: 0, west: 1, north: 2, south: 3 };
    const idx = dirMap[end];
    if (newBoard.openEnds[idx] !== undefined) {
      newBoard.openEnds[idx] = { value: newOpenPip, isDouble };
    } else {
      newBoard.openEnds.push({ value: newOpenPip, isDouble });
    }
  }

  return newBoard;
}

export function calculateScore(boardState: BoardState): number {
  if (boardState.openEnds.length === 0) return 0;

  const total = boardState.openEnds.reduce((sum, end) => {
    return sum + (end.isDouble ? end.value * 2 : end.value);
  }, 0);

  return total % 5 === 0 ? total : 0;
}

export function checkDomino(hand: Tile[]): boolean {
  return hand.length === 0;
}

export function checkBlocked(hands: Tile[][], boneyard: Tile[], boardState: BoardState): boolean {
  if (boneyard.length > 0) return false;

  const directions: Array<'east' | 'west' | 'north' | 'south'> = ['east', 'west', 'north', 'south'];

  for (const hand of hands) {
    for (const tile of hand) {
      for (const dir of directions) {
        if (isValidPlay(tile, dir, boardState)) return false;
      }
    }
  }

  return true;
}

export function resolveBlockedHand(hands: Tile[][], _playerScores: number[]): { winnerIndex: number; pipsGained: number } {
  let minPips = Infinity;
  let minTiles = Infinity;
  let winnerIndex = 0;

  for (let p = 0; p < hands.length; p++) {
    const pips = hands[p].reduce((sum, t) => sum + t.high + t.low, 0);
    const tileCount = hands[p].length;
    if (pips < minPips || (pips === minPips && tileCount < minTiles)) {
      minPips = pips;
      minTiles = tileCount;
      winnerIndex = p;
    }
  }

  const totalOpponentPips = hands.reduce((sum, hand, idx) => {
    if (idx === winnerIndex) return sum;
    return sum + hand.reduce((s, t) => s + t.high + t.low, 0);
  }, 0);

  return { winnerIndex, pipsGained: roundToNearest5(totalOpponentPips) };
}

export function roundToNearest5(n: number): number {
  return Math.round(n / 5) * 5;
}

export function calculateDominoBonus(hands: Tile[][], dominoingPlayerIndex: number): number {
  const totalPips = hands.reduce((sum, hand, idx) => {
    if (idx === dominoingPlayerIndex) return sum;
    return sum + hand.reduce((s, t) => s + t.high + t.low, 0);
  }, 0);
  return roundToNearest5(totalPips);
}

export function initializeGameState(playerIds: string[], targetScore: number): GameState {
  const tiles = generateTiles();
  const numPlayers = playerIds.length;
  const { hands, boneyard } = dealHands(tiles, numPlayers);
  const firstPlayer = determineFirstPlayer(hands);

  return {
    tiles,
    playerHands: hands,
    boneyard,
    board: {
      tiles: [],
      openEnds: [],
      spinner: null,
      arms: { north: [], south: [], east: [], west: [] },
    },
    currentPlayerIndex: firstPlayer,
    scores: new Array(numPlayers).fill(0) as number[],
    targetScore,
    spinner: null,
    arms: { north: [], south: [], east: [], west: [] },
    openEnds: [],
    handNumber: 1,
    phase: 'PLAYING',
    winnerId: null,
    playerIds,
  };
}
