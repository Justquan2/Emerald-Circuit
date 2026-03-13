import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

router.get('/elo', async (req: Request, res: Response): Promise<void> => {
  try {
    const mode = req.query.mode as string;
    if (mode !== 'ONE_V_ONE' && mode !== 'DRAW') {
      res.status(400).json({ error: 'mode must be ONE_V_ONE or DRAW' });
      return;
    }

    const users = await prisma.user.findMany({
      select: {
        id: true,
        playerNumber: true,
        displayName: true,
        elo1v1: true,
        eloDraw: true,
        lifetimeWins1v1: true,
        lifetimeLosses1v1: true,
      },
      orderBy: mode === 'ONE_V_ONE' ? { elo1v1: 'desc' } : { eloDraw: 'desc' },
      take: 50,
    });

    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/season', async (req: Request, res: Response): Promise<void> => {
  try {
    const { seasonId } = req.query as { seasonId?: string };
    if (!seasonId) {
      res.status(400).json({ error: 'seasonId is required' });
      return;
    }

    const standings = await prisma.seasonStanding.findMany({
      where: { seasonId },
      include: {
        user: {
          select: { id: true, playerNumber: true, displayName: true },
        },
      },
      orderBy: { points: 'desc' },
    });

    res.json(standings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
