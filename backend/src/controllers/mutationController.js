import { validateRestockPayload, validateSalePayload } from '../utils/mutationValidation.js';

export function createMutationController(repo, aiBridge = null) {
  return {
    async listMutations(req, res) {
      const result = await repo.listMutations(req.query);
      res.status(200).json({
        success: true,
        data: result.items,
        meta: result.meta,
      });
    },

    async recordSale(req, res) {
      const payload = validateSalePayload(req.body || {});
      const result = await repo.recordSale(payload);

      aiBridge?.notifyStockSync({
        event: 'STOCK_UPDATED',
        product_id: result.product.id,
        stok_pcs: result.product.stok_pcs,
        product: result.product,
      });

      res.status(201).json({
        success: true,
        message: `Penjualan ${payload.jumlah} pcs "${result.product.nama_produk}" (${payload.kanal}) berhasil dicatat. Sisa stok: ${result.product.stok_pcs} pcs.`,
        data: result,
      });
    },

    async recordRestock(req, res) {
      const payload = validateRestockPayload(req.body || {});
      const result = await repo.recordRestock(payload);

      aiBridge?.notifyStockSync({
        event: 'STOCK_UPDATED',
        product_id: result.product.id,
        stok_pcs: result.product.stok_pcs,
        product: result.product,
      });

      res.status(201).json({
        success: true,
        message: `Stok masuk +${payload.jumlah} pcs "${result.product.nama_produk}" berhasil dicatat. Stok terbaru: ${result.product.stok_pcs} pcs.`,
        data: result,
      });
    },
  };
}
