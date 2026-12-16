import { validateRestockPayload, validateSalePayload } from '../utils/mutationValidation.js';
import { parsePositiveIntId } from '../utils/productValidation.js';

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

    async getMutationById(req, res) {
      const id = parsePositiveIntId(req.params.id, 'ID transaksi');
      const mutation = await repo.getMutationById(id);
      res.status(200).json({
        success: true,
        data: mutation,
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

    async updateMutation(req, res) {
      const id = parsePositiveIntId(req.params.id, 'ID transaksi');
      const payload = validateSalePayload(req.body || {});
      const result = await repo.updateMutation(id, payload);

      const affected = Array.isArray(result.affected_products)
        ? result.affected_products
        : result.product
          ? [result.product]
          : [];
      for (const prod of affected) {
        aiBridge?.notifyStockSync({
          event: 'STOCK_UPDATED',
          product_id: prod.id,
          stok_pcs: prod.stok_pcs,
          product: prod,
        });
      }

      res.status(200).json({
        success: true,
        message: 'Transaksi penjualan berhasil diperbarui dan stok telah disesuaikan.',
        data: result,
      });
    },

    async deleteMutation(req, res) {
      const id = parsePositiveIntId(req.params.id, 'ID transaksi');
      const result = await repo.deleteMutation(id);

      if (result.product) {
        aiBridge?.notifyStockSync({
          event: 'STOCK_UPDATED',
          product_id: result.product.id,
          stok_pcs: result.product.stok_pcs,
          product: result.product,
        });
      }

      res.status(200).json({
        success: true,
        message: 'Transaksi berhasil dihapus dan stok produk telah dikembalikan.',
        data: result,
      });
    },
  };
}
