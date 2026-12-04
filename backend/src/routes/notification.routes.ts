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
    asyncHandler(async (req: Request, res: Response) => {
      const notifications = await notificationRepo.listForUser(req.user!.id);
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
    asyncHandler(async (req: Request, res: Response) => {
      const updatedCount = await notificationRepo.markAllRead(req.user!.id);
      res.status(200).json({ success: true, data: { updatedCount } });
    })
  );

  router.patch(
    '/:id/read',
    requireAuth,
    asyncHandler(async (req: Request, res: Response) => {
      const notifId = String(req.params.id);
      const existing = await notificationRepo.findById(notifId);
      if (!existing) throw notFound('Notification not found.');
      if (existing.userId !== req.user!.id) {
        throw forbidden('Cannot modify another user notification.');
      }
      const notification = await notificationRepo.markRead(notifId, req.user!.id);
      res.status(200).json({ success: true, data: { notification } });
    })
  );

  return router;
}
