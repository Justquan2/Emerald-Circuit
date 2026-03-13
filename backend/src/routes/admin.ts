import { Router, Request, Response } from 'express';
import { PrismaClient, Prisma, MatchStatus, GameMode } from '@prisma/client';
import { requireAdmin } from '../middleware/adminAuth';

const router = Router();
const prisma = new PrismaClient();

// Players
router.get('/players', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { search, suspended } = req.query as { search?: string; suspended?: string };

    const where: Prisma.UserWhereInput = {};
    if (search) {
      const isNum = /^\d+$/.test(search);
      where.OR = [
        { displayName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        ...(isNum ? [{ playerNumber: parseInt(search, 10) }] : []),
      ];
    }
    if (suspended !== undefined) {
      where.suspended = suspended === 'true';
    }

    const players = await prisma.user.findMany({
      where,
      select: {
        id: true, playerNumber: true, displayName: true, email: true, role: true,
        elo1v1: true, eloDraw: true, suspended: true, createdAt: true,
      },
      orderBy: { playerNumber: 'asc' },
    });

    res.json(players);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/players/:id', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true, playerNumber: true, displayName: true, email: true, role: true,
        elo1v1: true, eloDraw: true, seasonPoints1v1: true, seasonPointsDraw: true,
        lifetimePoints1v1: true, lifetimePointsDraw: true, lifetimeWins1v1: true,
        lifetimeLosses1v1: true, discordHandle: true, moneyEarned: true,
        tournamentWins: true, specialEventWins: true, createdAt: true, suspended: true,
        moderatorPermission: true,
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

router.patch('/players/:id/suspend', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { reason } = req.body as { reason?: string };

    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { suspended: !user.suspended },
    });

    await prisma.auditLog.create({
      data: {
        adminId: req.user!.userId,
        targetUserId: req.params.id,
        action: updated.suspended ? 'SUSPEND_USER' : 'UNSUSPEND_USER',
        reason: reason ?? null,
      },
    });

    res.json({ suspended: updated.suspended });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/players/:id/stats', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { reason, ...statsUpdate } = req.body as Record<string, unknown>;

    if (!reason) {
      res.status(400).json({ error: 'reason is required' });
      return;
    }

    const allowedFields = [
      'elo1v1', 'eloDraw', 'seasonPoints1v1', 'seasonPointsDraw',
      'lifetimePoints1v1', 'lifetimePointsDraw', 'lifetimeWins1v1', 'lifetimeLosses1v1',
      'moneyEarned', 'tournamentWins', 'specialEventWins', 'discordHandle',
    ];

    const safeUpdate: Prisma.UserUpdateInput = {};
    for (const key of allowedFields) {
      if (key in statsUpdate) {
        (safeUpdate as Record<string, unknown>)[key] = statsUpdate[key];
      }
    }

    await prisma.user.update({ where: { id: req.params.id }, data: safeUpdate });

    await prisma.auditLog.create({
      data: {
        adminId: req.user!.userId,
        targetUserId: req.params.id,
        action: 'UPDATE_STATS',
        reason: reason as string,
        changes: safeUpdate as Prisma.InputJsonValue,
      },
    });

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Seasons
router.post('/seasons', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, mode } = req.body as { name: string; mode: 'ONE_V_ONE' | 'DRAW' };
    if (!name || !mode) {
      res.status(400).json({ error: 'name and mode are required' });
      return;
    }

    const season = await prisma.season.create({
      data: { name, mode, status: 'PENDING' },
    });

    res.status(201).json(season);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/seasons/:id/start', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const season = await prisma.season.update({
      where: { id: req.params.id },
      data: { status: 'ACTIVE', startedAt: new Date() },
    });
    res.json(season);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/seasons/:id/end', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const season = await prisma.season.findUnique({
      where: { id: req.params.id },
      include: { standings: true },
    });
    if (!season) {
      res.status(404).json({ error: 'Season not found' });
      return;
    }

    await prisma.season.update({
      where: { id: req.params.id },
      data: { status: 'ENDED', endedAt: new Date() },
    });

    for (const standing of season.standings) {
      if (season.mode === 'ONE_V_ONE') {
        await prisma.user.update({
          where: { id: standing.userId },
          data: {
            lifetimePoints1v1: { increment: standing.points },
            seasonPoints1v1: 0,
          },
        });
      } else {
        await prisma.user.update({
          where: { id: standing.userId },
          data: {
            lifetimePointsDraw: { increment: standing.points },
            seasonPointsDraw: 0,
          },
        });
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/seasons/:id/tiebreak', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const season = await prisma.season.findUnique({ where: { id: req.params.id } });
    if (!season) {
      res.status(404).json({ error: 'Season not found' });
      return;
    }

    const match = await prisma.match.create({
      data: {
        mode: season.mode,
        ranked: false,
        status: 'LOBBY',
        targetScore: 250,
        turnTimerSecs: 60,
      },
    });

    await prisma.season.update({
      where: { id: req.params.id },
      data: { tiebreakMatchId: match.id },
    });

    res.json(match);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Events
router.post('/events', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, type, mode, fieldSize, prizeAmount, eventPoints, requiresRegistration, forcedTargetScore } = req.body as {
      name: string;
      type: 'TOURNAMENT' | 'SPECIAL_EVENT';
      mode: 'ONE_V_ONE' | 'DRAW';
      fieldSize?: number;
      prizeAmount?: number;
      eventPoints?: number;
      requiresRegistration?: boolean;
      forcedTargetScore?: number;
    };

    if (!name || !type || !mode) {
      res.status(400).json({ error: 'name, type, and mode are required' });
      return;
    }

    const event = await prisma.event.create({
      data: {
        name,
        type,
        mode,
        fieldSize: fieldSize ?? null,
        prizeAmount: prizeAmount ?? null,
        eventPoints: eventPoints ?? null,
        requiresRegistration: requiresRegistration ?? true,
        forcedTargetScore: forcedTargetScore ?? null,
        status: 'UPCOMING',
      },
    });

    res.status(201).json(event);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/events/:id/activate', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const event = await prisma.event.update({
      where: { id: req.params.id },
      data: { status: 'ACTIVE', startedAt: new Date() },
    });
    res.json(event);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/events/:id/deactivate', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const event = await prisma.event.update({
      where: { id: req.params.id },
      data: { status: 'ENDED', endedAt: new Date() },
    });
    res.json(event);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/events/:id/finalize', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { results } = req.body as {
      results: Array<{
        userId: string;
        placement: number;
        moneyEarned: number;
        eventPointsEarned: number;
      }>;
    };

    if (!Array.isArray(results)) {
      res.status(400).json({ error: 'results must be an array' });
      return;
    }

    const event = await prisma.event.findUnique({ where: { id: req.params.id } });
    if (!event) {
      res.status(404).json({ error: 'Event not found' });
      return;
    }

    for (const result of results) {
      await prisma.eventResult.create({
        data: {
          eventId: req.params.id,
          userId: result.userId,
          placement: result.placement,
          moneyEarned: result.moneyEarned,
          eventPointsEarned: result.eventPointsEarned,
        },
      });

      await prisma.user.update({
        where: { id: result.userId },
        data: {
          moneyEarned: { increment: result.moneyEarned },
          ...(result.placement === 1 && event.type === 'TOURNAMENT' ? { tournamentWins: { increment: 1 } } : {}),
          ...(result.placement === 1 && event.type === 'SPECIAL_EVENT' ? { specialEventWins: { increment: 1 } } : {}),
        },
      });
    }

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/events/:id/registrations', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const registrations = await prisma.eventRegistration.findMany({
      where: { eventId: req.params.id },
      include: {
        user: {
          select: { id: true, playerNumber: true, displayName: true, email: true },
        },
      },
      orderBy: { registeredAt: 'asc' },
    });
    res.json(registrations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Matches
router.get('/matches', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, mode, ranked } = req.query as { status?: string; mode?: string; ranked?: string };

    const where: Prisma.MatchWhereInput = {};
    if (status) where.status = status as MatchStatus;
    if (mode) where.mode = mode as GameMode;
    if (ranked !== undefined) where.ranked = ranked === 'true';

    const matches = await prisma.match.findMany({
      where,
      include: {
        players: {
          select: { userId: true, seatIndex: true, score: true, placement: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json(matches);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/matches/:id/cancel', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const match = await prisma.match.update({
      where: { id: req.params.id },
      data: { status: 'CANCELLED' },
    });
    res.json(match);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/matches/:id/resolve', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { winnerId } = req.body as { winnerId: string };
    if (!winnerId) {
      res.status(400).json({ error: 'winnerId is required' });
      return;
    }

    const match = await prisma.match.update({
      where: { id: req.params.id },
      data: { status: 'COMPLETED', winnerId, completedAt: new Date() },
    });
    res.json(match);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Theme
router.get('/theme', requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  try {
    const theme = await prisma.appTheme.upsert({
      where: { id: 'default' },
      update: {},
      create: { id: 'default', accentColor: '#10b981', textColor: '#ffffff' },
    });
    res.json(theme);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/theme', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { accentColor, textColor, logoLightUrl, logoDarkUrl } = req.body as {
      accentColor?: string;
      textColor?: string;
      logoLightUrl?: string;
      logoDarkUrl?: string;
    };

    const theme = await prisma.appTheme.upsert({
      where: { id: 'default' },
      update: {
        ...(accentColor ? { accentColor } : {}),
        ...(textColor ? { textColor } : {}),
        ...(logoLightUrl !== undefined ? { logoLightUrl } : {}),
        ...(logoDarkUrl !== undefined ? { logoDarkUrl } : {}),
      },
      create: {
        id: 'default',
        accentColor: accentColor ?? '#10b981',
        textColor: textColor ?? '#ffffff',
        logoLightUrl: logoLightUrl ?? null,
        logoDarkUrl: logoDarkUrl ?? null,
      },
    });

    res.json(theme);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Moderators
router.get('/moderators', requireAdmin, async (_req: Request, res: Response): Promise<void> => {
  try {
    const moderators = await prisma.user.findMany({
      where: { role: 'MODERATOR' },
      select: {
        id: true, playerNumber: true, displayName: true, email: true,
        moderatorPermission: true,
      },
    });
    res.json(moderators);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/moderators/:userId/permissions', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { canCreateEvents, canMessagePlayers, canContactPlayers, canManageRegistrations } = req.body as {
      canCreateEvents?: boolean;
      canMessagePlayers?: boolean;
      canContactPlayers?: boolean;
      canManageRegistrations?: boolean;
    };

    const permission = await prisma.moderatorPermission.upsert({
      where: { userId: req.params.userId },
      update: {
        ...(canCreateEvents !== undefined ? { canCreateEvents } : {}),
        ...(canMessagePlayers !== undefined ? { canMessagePlayers } : {}),
        ...(canContactPlayers !== undefined ? { canContactPlayers } : {}),
        ...(canManageRegistrations !== undefined ? { canManageRegistrations } : {}),
      },
      create: {
        userId: req.params.userId,
        canCreateEvents: canCreateEvents ?? false,
        canMessagePlayers: canMessagePlayers ?? false,
        canContactPlayers: canContactPlayers ?? false,
        canManageRegistrations: canManageRegistrations ?? false,
      },
    });

    res.json(permission);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Audit
router.get('/audit', requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const page = parseInt((req.query.page as string) ?? '1', 10);
    const limit = parseInt((req.query.limit as string) ?? '50', 10);
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        skip,
        take: limit,
        include: {
          admin: { select: { id: true, playerNumber: true, displayName: true } },
          targetUser: { select: { id: true, playerNumber: true, displayName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.count(),
    ]);

    res.json({ logs, total, page, limit });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
