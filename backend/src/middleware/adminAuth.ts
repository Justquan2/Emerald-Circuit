import { Request, Response, NextFunction } from 'express';
import { authenticate } from './auth';

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  authenticate(req, res, () => {
    if (!req.user || req.user.role !== 'MASTER_ADMIN') {
      res.status(403).json({ error: 'Forbidden: MASTER_ADMIN role required' });
      return;
    }
    next();
  });
}

export function requireModerator(req: Request, res: Response, next: NextFunction): void {
  authenticate(req, res, () => {
    if (!req.user || (req.user.role !== 'MODERATOR' && req.user.role !== 'MASTER_ADMIN')) {
      res.status(403).json({ error: 'Forbidden: MODERATOR role required' });
      return;
    }
    next();
  });
}
