import { Router, type Request, type RequestHandler, type Response } from 'express';
import type { NotificationRepository } from '../repositories/notification.repository.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { forbidden, notFound } from '../utils/errors.js';

export function createNotificationRouter(
  notificationRepo: NotificationRepository,
  requireAuth: RequestHandler
): Router {
  const router = Router();

  router.get(
    '/',
    requireAuth,
    asyncHandler((req: Request, res: Response) => {
      const notifications = notificationRepo.listForUser(req.user!.id);
      const unreadCount = notifications.filter((n) => !n.read).length;
      res.status(200).json({
        success: true,
        data: { notifications, unreadCount },
      });
    })
  );

  router.post(
    '/read-all',
    requireAuth,
    asyncHandler((req: Request, res: Response) => {
      const updatedCount = notificationRepo.markAllRead(req.user!.id);
      res.status(200).json({ success: true, data: { updatedCount } });
    })
  );

  router.patch(
    '/:id/read',
    requireAuth,
    asyncHandler((req: Request, res: Response) => {
      const notifId = String(req.params.id);
      const existing = notificationRepo.findById(notifId);
      if (!existing) throw notFound('Notification not found.');
      if (existing.userId !== req.user!.id) {
        throw forbidden('Cannot modify another user notification.');
      }
      const notification = notificationRepo.markRead(notifId, req.user!.id);
      res.status(200).json({ success: true, data: { notification } });
    })
  );

  return router;
}
