import { Router } from 'express';
import { createMutationController } from '../controllers/mutationController.js';
import { asyncHandler } from '../middlewares/errorHandler.js';

export function createMutationRouter(repo, aiBridge = null) {
  const router = Router();
  const controller = createMutationController(repo, aiBridge);

  router.get('/', asyncHandler(controller.listMutations));
  router.get('/:id', asyncHandler(controller.getMutationById));
  // POST /mutations atau POST /transactions mencatat penjualan barang keluar secara default
  router.post('/', asyncHandler(controller.recordSale));
  router.post('/sale', asyncHandler(controller.recordSale));
  router.post('/restock', asyncHandler(controller.recordRestock));
  router.put('/:id', asyncHandler(controller.updateMutation));
  router.patch('/:id', asyncHandler(controller.updateMutation));
  router.delete('/:id', asyncHandler(controller.deleteMutation));

  return router;
}
