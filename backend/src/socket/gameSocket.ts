import { Server, Socket } from 'socket.io';
import { PrismaClient, Prisma } from '@prisma/client';
import * as gameEngine from '../services/gameEngine';
import { setPresence, removePresence, updateStatus } from '../services/presenceService';
import { verifyToken } from '../services/authService';
import { GameState } from '../models/types';

const prisma = new PrismaClient();

const turnTimers = new Map<string, NodeJS.Timeout>();

const HIDDEN_TILE_VALUE = -1;

interface AuthenticatedSocket extends Socket {
  userId: string;
  role: string;
}

export function setupGameSocket(io: Server): void {
  io.use((socket, next) => {
    const token = socket.handshake.auth.token as string;
    if (!token) return next(new Error('Unauthorized'));
    try {
      const payload = verifyToken(token);
      (socket as AuthenticatedSocket).userId = payload.userId;
      (socket as AuthenticatedSocket).role = payload.role;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const authSocket = socket as AuthenticatedSocket;
    const userId = authSocket.userId;
    setPresence(userId, socket.id, 'online');
    io.emit('presence_update', { userId, status: 'online' });

    socket.on('join_match', async ({ matchId }: { matchId: string }) => {
      try {
        const match = await prisma.match.findUnique({
          where: { id: matchId },
          include: { players: true },
        });
        if (!match) return socket.emit('error', { message: 'Match not found' });

        const player = match.players.find(p => p.userId === userId);
        if (!player) return socket.emit('error', { message: 'Not a participant' });

        await socket.join(matchId);
        const presenceStatus = match.status === 'IN_PROGRESS' ? 'in_game' : 'in_lobby';
        updateStatus(userId, presenceStatus);
        io.emit('presence_update', { userId, status: presenceStatus });

        if (match.gameState && match.status === 'IN_PROGRESS') {
          const gameState = match.gameState as unknown as GameState;
          const playerIndex = gameState.playerIds.indexOf(userId);
          socket.emit('game_state', sanitizeGameState(gameState, playerIndex));
        }
      } catch {
        socket.emit('error', { message: 'Server error' });
      }
    });

    socket.on('ready', async ({ matchId }: { matchId: string }) => {
      try {
        const match = await prisma.match.findUnique({
          where: { id: matchId },
          include: { players: true },
        });
        if (!match || match.status !== 'LOBBY') return;

        const player = match.players.find(p => p.userId === userId);
        if (!player) return;

        const currentState = (match.gameState as { readyPlayers?: string[] } | null) ?? { readyPlayers: [] };
        if (!currentState.readyPlayers) currentState.readyPlayers = [];
        if (!currentState.readyPlayers.includes(userId)) {
          currentState.readyPlayers.push(userId);
        }

        await prisma.match.update({
          where: { id: matchId },
          data: { gameState: currentState as unknown as Prisma.InputJsonValue },
        });

        io.to(matchId).emit('game_state', { readyPlayers: currentState.readyPlayers });
      } catch {
        socket.emit('error', { message: 'Server error' });
      }
    });

    socket.on('play_tile', async ({ matchId, tileIndex, end }: { matchId: string; tileIndex: number; end: 'east' | 'west' | 'north' | 'south' }) => {
      try {
        const match = await prisma.match.findUnique({ where: { id: matchId }, include: { players: true } });
        if (!match || match.status !== 'IN_PROGRESS') return socket.emit('error', { message: 'Match not active' });

        const gameState = match.gameState as unknown as GameState;
        const playerIndex = gameState.playerIds.indexOf(userId);
        if (playerIndex === -1 || gameState.currentPlayerIndex !== playerIndex) {
          return socket.emit('error', { message: 'Not your turn' });
        }

        const hand = gameState.playerHands[playerIndex];
        const tile = hand[tileIndex];
        if (!tile) return socket.emit('error', { message: 'Invalid tile index' });

        if (!gameEngine.isValidPlay(tile, end, gameState.board)) {
          return socket.emit('error', { message: 'Invalid play' });
        }

        clearTurnTimer(matchId);

        gameState.board = gameEngine.applyPlay(gameState.board, tile, end);
        gameState.openEnds = gameState.board.openEnds;
        gameState.arms = gameState.board.arms;
        gameState.spinner = gameState.board.spinner;
        gameState.playerHands[playerIndex] = hand.filter((_, i) => i !== tileIndex);

        const playScore = gameEngine.calculateScore(gameState.board);
        if (playScore > 0) {
          gameState.scores[playerIndex] += playScore;
        }

        io.to(matchId).emit('tile_played', { userId, tile, end, score: playScore });
        io.to(matchId).emit('score_update', { scores: gameState.scores });

        if (gameEngine.checkDomino(gameState.playerHands[playerIndex])) {
          const bonus = gameEngine.calculateDominoBonus(gameState.playerHands, playerIndex);
          gameState.scores[playerIndex] += bonus;
          io.to(matchId).emit('score_update', { scores: gameState.scores });

          if (gameState.scores[playerIndex] >= gameState.targetScore) {
            await endGame(io, matchId, match, gameState, playerIndex);
            return;
          }

          await startNewHand(io, matchId, match, gameState);
          return;
        }

        if (gameEngine.checkBlocked(gameState.playerHands, gameState.boneyard, gameState.board)) {
          const { winnerIndex, pipsGained } = gameEngine.resolveBlockedHand(gameState.playerHands, gameState.scores);
          gameState.scores[winnerIndex] += pipsGained;
          io.to(matchId).emit('score_update', { scores: gameState.scores });

          if (gameState.scores[winnerIndex] >= gameState.targetScore) {
            await endGame(io, matchId, match, gameState, winnerIndex);
            return;
          }

          await startNewHand(io, matchId, match, gameState);
          return;
        }

        gameState.currentPlayerIndex = (playerIndex + 1) % gameState.playerIds.length;
        await prisma.match.update({ where: { id: matchId }, data: { gameState: gameState as unknown as Prisma.InputJsonValue } });

        io.to(matchId).emit('turn_start', {
          currentPlayerIndex: gameState.currentPlayerIndex,
          currentPlayerId: gameState.playerIds[gameState.currentPlayerIndex],
        });

        await broadcastGameState(io, matchId, gameState);
        startTurnTimer(io, matchId, match.turnTimerSecs, gameState);
      } catch {
        socket.emit('error', { message: 'Server error' });
      }
    });

    socket.on('draw_tile', async ({ matchId }: { matchId: string }) => {
      try {
        const match = await prisma.match.findUnique({ where: { id: matchId }, include: { players: true } });
        if (!match || match.status !== 'IN_PROGRESS') return socket.emit('error', { message: 'Match not active' });

        const gameState = match.gameState as unknown as GameState;
        const playerIndex = gameState.playerIds.indexOf(userId);
        if (playerIndex === -1 || gameState.currentPlayerIndex !== playerIndex) {
          return socket.emit('error', { message: 'Not your turn' });
        }

        if (gameState.boneyard.length === 0) {
          return socket.emit('error', { message: 'Boneyard is empty' });
        }

        clearTurnTimer(matchId);

        const drawnTile = gameState.boneyard.pop()!;
        gameState.playerHands[playerIndex].push(drawnTile);

        await prisma.match.update({ where: { id: matchId }, data: { gameState: gameState as unknown as Prisma.InputJsonValue } });

        socket.emit('game_state', sanitizeGameState(gameState, playerIndex));

        const dirs: Array<'east' | 'west' | 'north' | 'south'> = ['east', 'west', 'north', 'south'];
        const canPlay = dirs.some(d => gameEngine.isValidPlay(drawnTile, d, gameState.board));

        if (!canPlay) {
          gameState.currentPlayerIndex = (playerIndex + 1) % gameState.playerIds.length;
          await prisma.match.update({ where: { id: matchId }, data: { gameState: gameState as unknown as Prisma.InputJsonValue } });
          io.to(matchId).emit('turn_start', {
            currentPlayerIndex: gameState.currentPlayerIndex,
            currentPlayerId: gameState.playerIds[gameState.currentPlayerIndex],
          });
          startTurnTimer(io, matchId, match.turnTimerSecs, gameState);
        } else {
          startTurnTimer(io, matchId, match.turnTimerSecs, gameState);
        }
      } catch {
        socket.emit('error', { message: 'Server error' });
      }
    });

    socket.on('pass_turn', async ({ matchId }: { matchId: string }) => {
      try {
        const match = await prisma.match.findUnique({ where: { id: matchId }, include: { players: true } });
        if (!match || match.status !== 'IN_PROGRESS') return socket.emit('error', { message: 'Match not active' });

        const gameState = match.gameState as unknown as GameState;
        const playerIndex = gameState.playerIds.indexOf(userId);
        if (playerIndex === -1 || gameState.currentPlayerIndex !== playerIndex) {
          return socket.emit('error', { message: 'Not your turn' });
        }

        clearTurnTimer(matchId);

        gameState.currentPlayerIndex = (playerIndex + 1) % gameState.playerIds.length;
        await prisma.match.update({ where: { id: matchId }, data: { gameState: gameState as unknown as Prisma.InputJsonValue } });

        io.to(matchId).emit('turn_start', {
          currentPlayerIndex: gameState.currentPlayerIndex,
          currentPlayerId: gameState.playerIds[gameState.currentPlayerIndex],
        });

        await broadcastGameState(io, matchId, gameState);
        startTurnTimer(io, matchId, match.turnTimerSecs, gameState);
      } catch {
        socket.emit('error', { message: 'Server error' });
      }
    });

    socket.on('disconnect', () => {
      const disconnectedUserId = removePresence(socket.id);
      if (disconnectedUserId) {
        io.emit('presence_update', { userId: disconnectedUserId, status: 'offline' });
        io.emit('player_disconnected', { userId: disconnectedUserId });
      }
    });
  });
}

type SanitizedGameState = {
  board: GameState['board'];
  scores: GameState['scores'];
  currentPlayerIndex: GameState['currentPlayerIndex'];
  boneyard: { high: number; low: number }[];
  hand: GameState['playerHands'][0];
  handCounts: number[];
  openEnds: GameState['openEnds'];
  arms: GameState['arms'];
  spinner: GameState['spinner'];
  phase: GameState['phase'];
  winnerId: GameState['winnerId'];
  playerIds: GameState['playerIds'];
  targetScore: GameState['targetScore'];
  handNumber: GameState['handNumber'];
};

function sanitizeGameState(gameState: GameState, viewingPlayerIndex: number): SanitizedGameState {
  return {
    board: gameState.board,
    scores: gameState.scores,
    currentPlayerIndex: gameState.currentPlayerIndex,
    boneyard: gameState.boneyard.map(() => ({ high: HIDDEN_TILE_VALUE, low: HIDDEN_TILE_VALUE })),
    hand: gameState.playerHands[viewingPlayerIndex] ?? [],
    handCounts: gameState.playerHands.map(h => h.length),
    openEnds: gameState.openEnds,
    arms: gameState.arms,
    spinner: gameState.spinner,
    phase: gameState.phase,
    winnerId: gameState.winnerId,
    playerIds: gameState.playerIds,
    targetScore: gameState.targetScore,
    handNumber: gameState.handNumber,
  };
}

async function broadcastGameState(io: Server, matchId: string, gameState: GameState): Promise<void> {
  const sockets = await io.in(matchId).fetchSockets();
  for (const s of sockets) {
    const uid = (s as unknown as AuthenticatedSocket).userId;
    const playerIndex = gameState.playerIds.indexOf(uid);
    if (playerIndex !== -1) {
      s.emit('game_state', sanitizeGameState(gameState, playerIndex));
    }
  }
}

function startTurnTimer(io: Server, matchId: string, turnTimerSecs: number, gameState: GameState): void {
  clearTurnTimer(matchId);
  const timer = setTimeout(async () => {
    try {
      const match = await prisma.match.findUnique({ where: { id: matchId }, include: { players: true } });
      if (!match || match.status !== 'IN_PROGRESS') return;

      const currentState = match.gameState as unknown as GameState;
      const timedOutPlayerIndex = currentState.currentPlayerIndex;
      const timedOutUserId = currentState.playerIds[timedOutPlayerIndex];

      await prisma.matchPlayer.updateMany({
        where: { matchId, userId: timedOutUserId },
        data: { timedOut: true },
      });

      io.to(matchId).emit('player_timeout', { userId: timedOutUserId });

      currentState.currentPlayerIndex = (timedOutPlayerIndex + 1) % currentState.playerIds.length;
      await prisma.match.update({ where: { id: matchId }, data: { gameState: currentState as unknown as Prisma.InputJsonValue } });

      io.to(matchId).emit('turn_start', {
        currentPlayerIndex: currentState.currentPlayerIndex,
        currentPlayerId: currentState.playerIds[currentState.currentPlayerIndex],
      });

      startTurnTimer(io, matchId, turnTimerSecs, currentState);
    } catch (err) {
      console.error(`[turnTimer] Error processing timeout for match ${matchId}:`, err);
    }
  }, turnTimerSecs * 1000);

  turnTimers.set(matchId, timer);
}

function clearTurnTimer(matchId: string): void {
  const timer = turnTimers.get(matchId);
  if (timer) {
    clearTimeout(timer);
    turnTimers.delete(matchId);
  }
}

async function endGame(
  io: Server,
  matchId: string,
  match: { turnTimerSecs: number },
  gameState: GameState,
  winnerIndex: number
): Promise<void> {
  gameState.phase = 'GAME_OVER';
  gameState.winnerId = gameState.playerIds[winnerIndex];

  clearTurnTimer(matchId);

  await prisma.match.update({
    where: { id: matchId },
    data: {
      status: 'COMPLETED',
      winnerId: gameState.winnerId,
      completedAt: new Date(),
      gameState: gameState as unknown as Prisma.InputJsonValue,
    },
  });

  const sortedPlayers = gameState.playerIds
    .map((id, idx) => ({ id, score: gameState.scores[idx], idx }))
    .sort((a, b) => b.score - a.score);

  for (let i = 0; i < sortedPlayers.length; i++) {
    const sp = sortedPlayers[i];
    await prisma.matchPlayer.updateMany({
      where: { matchId, userId: sp.id },
      data: {
        placement: i + 1,
        score: sp.score,
        pipCount: gameState.playerHands[sp.idx].reduce((s, t) => s + t.high + t.low, 0),
        tileCount: gameState.playerHands[sp.idx].length,
      },
    });
  }

  io.to(matchId).emit('game_over', {
    winnerId: gameState.winnerId,
    scores: gameState.scores,
    playerIds: gameState.playerIds,
  });
}

async function startNewHand(
  io: Server,
  matchId: string,
  match: { turnTimerSecs: number },
  gameState: GameState
): Promise<void> {
  gameState.handNumber += 1;
  gameState.phase = 'HAND_OVER';

  io.to(matchId).emit('hand_over', {
    scores: gameState.scores,
    handNumber: gameState.handNumber - 1,
  });

  const tiles = gameEngine.generateTiles();
  const { hands, boneyard } = gameEngine.dealHands(tiles, gameState.playerIds.length);
  const firstPlayer = gameEngine.determineFirstPlayer(hands);

  gameState.playerHands = hands;
  gameState.boneyard = boneyard;
  gameState.board = {
    tiles: [],
    openEnds: [],
    spinner: null,
    arms: { north: [], south: [], east: [], west: [] },
  };
  gameState.openEnds = [];
  gameState.arms = { north: [], south: [], east: [], west: [] };
  gameState.spinner = null;
  gameState.currentPlayerIndex = firstPlayer;
  gameState.phase = 'PLAYING';

  await prisma.match.update({ where: { id: matchId }, data: { gameState: gameState as unknown as Prisma.InputJsonValue } });

  io.to(matchId).emit('turn_start', {
    currentPlayerIndex: gameState.currentPlayerIndex,
    currentPlayerId: gameState.playerIds[gameState.currentPlayerIndex],
  });

  await broadcastGameState(io, matchId, gameState);
  startTurnTimer(io, matchId, match.turnTimerSecs, gameState);
}
