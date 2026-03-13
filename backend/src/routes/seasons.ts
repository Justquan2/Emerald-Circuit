import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

router.get('/', async (_req: Request, res: Response): Promise<void> => {
  try {
    const seasons = await prisma.season.findMany({
      include: {
        _count: { select: { standings: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(seasons);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const season = await prisma.season.findUnique({
      where: { id: req.params.id },
      include: {
        standings: {
          include: {
            user: {
              select: { id: true, playerNumber: true, displayName: true },
            },
          },
          orderBy: { points: 'desc' },
        },
      },
    });

    if (!season) {
      res.status(404).json({ error: 'Season not found' });
      return;
    }

    res.json(season);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
