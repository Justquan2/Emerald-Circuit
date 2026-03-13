import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

router.get('/profile/:identifier', async (req: Request, res: Response): Promise<void> => {
  try {
    const { identifier } = req.params;
    const isNumber = /^\d+$/.test(identifier);

    const user = await prisma.user.findFirst({
      where: isNumber ? { playerNumber: parseInt(identifier, 10) } : { displayName: identifier },
      select: {
        id: true, playerNumber: true, displayName: true, role: true,
        elo1v1: true, eloDraw: true, seasonPoints1v1: true, seasonPointsDraw: true,
        lifetimePoints1v1: true, lifetimePointsDraw: true, lifetimeWins1v1: true,
        lifetimeLosses1v1: true, discordHandle: true, moneyEarned: true,
        tournamentWins: true, specialEventWins: true, createdAt: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/me', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true, playerNumber: true, displayName: true, email: true, role: true,
        elo1v1: true, eloDraw: true, seasonPoints1v1: true, seasonPointsDraw: true,
        lifetimePoints1v1: true, lifetimePointsDraw: true, lifetimeWins1v1: true,
        lifetimeLosses1v1: true, discordHandle: true, moneyEarned: true,
        tournamentWins: true, specialEventWins: true, createdAt: true, suspended: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
