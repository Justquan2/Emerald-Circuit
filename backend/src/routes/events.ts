import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import * as eventService from '../services/eventService';

const router = Router();

router.get('/active', async (_req: Request, res: Response): Promise<void> => {
  try {
    const events = await eventService.getActiveEvents();
    res.json(events);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/register', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const registration = await eventService.registerForEvent(req.params.id, req.user!.userId);
    res.status(201).json(registration);
  } catch (err) {
    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

export default router;
