import { parsePositiveIntId } from '../utils/productValidation.js';

export function createNotificationController(repo) {
  return {
    async listNotifications(_req, res) {
      const result = await repo.listNotifications();
      res.status(200).json({
        success: true,
        data: result.items,
        meta: result.meta,
      });
    },

    async markRead(req, res) {
      const productId = parsePositiveIntId(req.params.productId, 'product_id');
      const updated = await repo.markNotificationRead(productId);
      res.status(200).json({
        success: true,
        message: 'Notifikasi ditandai sudah dibaca.',
        data: updated,
      });
    },

    async markAllRead(_req, res) {
      const result = await repo.markAllNotificationsRead();
      res.status(200).json({
        success: true,
        message: 'Seluruh notifikasi ditandai sudah dibaca.',
        data: result,
      });
    },
  };
}
