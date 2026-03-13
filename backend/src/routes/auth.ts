import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { hashPassword, comparePassword, generateToken } from '../services/authService';
import { authenticate } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

const signupSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(3).max(30),
  password: z.string().min(6),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/signup', async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors });
      return;
    }

    const { email, displayName, password } = parsed.data;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { displayName }] },
    });
    if (existing) {
      res.status(409).json({ error: 'Email or display name already in use' });
      return;
    }

    const maxPlayerNumber = await prisma.user.aggregate({ _max: { playerNumber: true } });
    const playerNumber = (maxPlayerNumber._max.playerNumber ?? 999) + 1;

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: { email, displayName, passwordHash, playerNumber, role: 'PLAYER' },
    });

    const token = generateToken(user.id, user.role);
    res.status(201).json({ token, user: { id: user.id, playerNumber: user.playerNumber, displayName: user.displayName, email: user.email, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors });
      return;
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    if (user.suspended) {
      res.status(403).json({ error: 'Account suspended' });
      return;
    }

    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const token = generateToken(user.id, user.role);
    res.json({ token, user: { id: user.id, playerNumber: user.playerNumber, displayName: user.displayName, email: user.email, role: user.role } });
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
