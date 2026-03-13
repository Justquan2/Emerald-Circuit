import { Router, Request, Response } from 'express';
import { PrismaClient, Prisma } from '@prisma/client';
import { authenticate } from '../middleware/auth';
import * as gameEngine from '../services/gameEngine';
import { GameState } from '../models/types';

const router = Router();
const prisma = new PrismaClient();

router.post('/create', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { mode, ranked, targetScore, turnTimerSecs, eventId } = req.body as {
      mode: 'ONE_V_ONE' | 'DRAW';
      ranked?: boolean;
      targetScore?: number;
      turnTimerSecs?: number;
      eventId?: string;
    };

    if (!mode || !['ONE_V_ONE', 'DRAW'].includes(mode)) {
      res.status(400).json({ error: 'Invalid mode' });
      return;
    }

    const match = await prisma.match.create({
      data: {
        mode,
        ranked: ranked ?? false,
        status: 'LOBBY',
        targetScore: targetScore ?? 250,
        turnTimerSecs: turnTimerSecs ?? 60,
        eventId: eventId ?? null,
        players: {
          create: {
            userId: req.user!.userId,
            seatIndex: 0,
          },
        },
      },
      include: { players: true },
    });

    res.status(201).json(match);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/invite', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { identifier } = req.body as { identifier: string };

    const match = await prisma.match.findUnique({ where: { id }, include: { players: true } });
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    if (match.status !== 'LOBBY') {
      res.status(400).json({ error: 'Match is not in lobby' });
      return;
    }

    const isNumber = /^\d+$/.test(identifier);
    const invitedUser = await prisma.user.findFirst({
      where: isNumber ? { playerNumber: parseInt(identifier, 10) } : { displayName: identifier },
    });

    if (!invitedUser) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const alreadyIn = match.players.find(p => p.userId === invitedUser.id);
    if (alreadyIn) {
      res.status(409).json({ error: 'Player already in match' });
      return;
    }

    const seatIndex = match.players.length;
    const matchPlayer = await prisma.matchPlayer.create({
      data: { matchId: id, userId: invitedUser.id, seatIndex },
    });

    res.json(matchPlayer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/start', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const match = await prisma.match.findUnique({ where: { id }, include: { players: true } });
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    if (match.status !== 'LOBBY') {
      res.status(400).json({ error: 'Match is not in lobby' });
      return;
    }

    const isCreator = match.players.find(p => p.userId === req.user!.userId && p.seatIndex === 0);
    if (!isCreator) {
      res.status(403).json({ error: 'Only the match creator can start the match' });
      return;
    }

    if (match.players.length < 2) {
      res.status(400).json({ error: 'Need at least 2 players to start' });
      return;
    }

    const sortedPlayers = match.players.sort((a, b) => a.seatIndex - b.seatIndex);
    const playerIds = sortedPlayers.map(p => p.userId);

    const gameState = gameEngine.initializeGameState(playerIds, match.targetScore);

    const updatedMatch = await prisma.match.update({
      where: { id },
      data: { status: 'IN_PROGRESS', gameState: gameState as unknown as Prisma.InputJsonValue },
      include: { players: true },
    });

    res.json(updatedMatch);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/play', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { tileIndex, end } = req.body as { tileIndex: number; end: 'east' | 'west' | 'north' | 'south' };

    const match = await prisma.match.findUnique({ where: { id }, include: { players: true } });
    if (!match || match.status !== 'IN_PROGRESS') {
      res.status(400).json({ error: 'Match not active' });
      return;
    }

    const gameState = match.gameState as unknown as GameState;
    const playerIndex = gameState.playerIds.indexOf(req.user!.userId);
    if (playerIndex === -1 || gameState.currentPlayerIndex !== playerIndex) {
      res.status(403).json({ error: 'Not your turn' });
      return;
    }

    const hand = gameState.playerHands[playerIndex];
    const tile = hand[tileIndex];
    if (!tile) {
      res.status(400).json({ error: 'Invalid tile index' });
      return;
    }

    if (!gameEngine.isValidPlay(tile, end, gameState.board)) {
      res.status(400).json({ error: 'Invalid play' });
      return;
    }

    gameState.board = gameEngine.applyPlay(gameState.board, tile, end);
    gameState.openEnds = gameState.board.openEnds;
    gameState.arms = gameState.board.arms;
    gameState.spinner = gameState.board.spinner;
    gameState.playerHands[playerIndex] = hand.filter((_, i) => i !== tileIndex);

    const playScore = gameEngine.calculateScore(gameState.board);
    if (playScore > 0) {
      gameState.scores[playerIndex] += playScore;
    }

    gameState.currentPlayerIndex = (playerIndex + 1) % gameState.playerIds.length;

    await prisma.match.update({
      where: { id },
      data: { gameState: gameState as unknown as Prisma.InputJsonValue },
    });

    res.json({ gameState, playScore });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/draw', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const match = await prisma.match.findUnique({ where: { id }, include: { players: true } });
    if (!match || match.status !== 'IN_PROGRESS') {
      res.status(400).json({ error: 'Match not active' });
      return;
    }

    const gameState = match.gameState as unknown as GameState;
    const playerIndex = gameState.playerIds.indexOf(req.user!.userId);
    if (playerIndex === -1 || gameState.currentPlayerIndex !== playerIndex) {
      res.status(403).json({ error: 'Not your turn' });
      return;
    }

    if (gameState.boneyard.length === 0) {
      res.status(400).json({ error: 'Boneyard is empty' });
      return;
    }

    const drawnTile = gameState.boneyard.pop()!;
    gameState.playerHands[playerIndex].push(drawnTile);

    await prisma.match.update({
      where: { id },
      data: { gameState: gameState as unknown as Prisma.InputJsonValue },
    });

    res.json({ drawnTile });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/pass', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const match = await prisma.match.findUnique({ where: { id }, include: { players: true } });
    if (!match || match.status !== 'IN_PROGRESS') {
      res.status(400).json({ error: 'Match not active' });
      return;
    }

    const gameState = match.gameState as unknown as GameState;
    const playerIndex = gameState.playerIds.indexOf(req.user!.userId);
    if (playerIndex === -1 || gameState.currentPlayerIndex !== playerIndex) {
      res.status(403).json({ error: 'Not your turn' });
      return;
    }

    gameState.currentPlayerIndex = (playerIndex + 1) % gameState.playerIds.length;

    await prisma.match.update({
      where: { id },
      data: { gameState: gameState as unknown as Prisma.InputJsonValue },
    });

    res.json({ currentPlayerIndex: gameState.currentPlayerIndex });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/my', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const matches = await prisma.match.findMany({
      where: {
        players: { some: { userId: req.user!.userId } },
      },
      include: {
        players: {
          select: { userId: true, seatIndex: true, score: true, placement: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    res.json(matches);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const match = await prisma.match.findUnique({
      where: { id },
      include: { players: true },
    });

    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }

    const isPlayer = match.players.some(p => p.userId === req.user!.userId);
    if (!isPlayer) {
      res.status(403).json({ error: 'Not a participant' });
      return;
    }

    if (match.gameState && match.status === 'IN_PROGRESS') {
      const gameState = match.gameState as unknown as GameState;
      const playerIndex = gameState.playerIds.indexOf(req.user!.userId);
      const sanitized = {
        ...match,
        gameState: {
          board: gameState.board,
          scores: gameState.scores,
          currentPlayerIndex: gameState.currentPlayerIndex,
          handCounts: gameState.playerHands.map(h => h.length),
          hand: playerIndex !== -1 ? gameState.playerHands[playerIndex] : [],
          openEnds: gameState.openEnds,
          arms: gameState.arms,
          spinner: gameState.spinner,
          phase: gameState.phase,
          winnerId: gameState.winnerId,
          playerIds: gameState.playerIds,
          targetScore: gameState.targetScore,
          handNumber: gameState.handNumber,
          boneyardCount: gameState.boneyard.length,
        },
      };
      res.json(sanitized);
      return;
    }

    res.json(match);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
