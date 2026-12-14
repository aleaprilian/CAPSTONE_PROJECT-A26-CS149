import { getIsoWeekPeriodeLabel } from '../services/aiBridgeService.js';
import { AppError } from '../utils/errors.js';
import { assertPrivacySafeObject } from '../utils/mutationValidation.js';

export function createRestockController(repo, aiBridge, { refreshCooldownMs = 0 } = {}) {
  let lastForceRefreshMs = 0;

  function summarizeForecasts(forecasts) {
    const needRestock = forecasts.filter((f) => (f.saran_tambah_pcs || 0) > 0);
    const totalSaranTambah = needRestock.reduce((acc, f) => acc + f.saran_tambah_pcs, 0);

    const catAgg = new Map();
    for (const item of forecasts) {
      const cat = item.nama_kategori || 'Lainnya';
      const prev = catAgg.get(cat) || {
        nama_kategori: cat,
        prediksi_7_hari: 0,
        saran_tambah_pcs: 0,
        stok_tersisa: 0,
      };
      prev.prediksi_7_hari += item.prediksi_7_hari || 0;
      prev.saran_tambah_pcs += item.saran_tambah_pcs || 0;
      prev.stok_tersisa += item.stok_pcs || 0;
      catAgg.set(cat, prev);
    }

    const ringkasanKategori = [...catAgg.values()].sort(
      (a, b) => b.saran_tambah_pcs - a.saran_tambah_pcs || b.prediksi_7_hari - a.prediksi_7_hari,
    );

    return {
      kpis: {
        perlu_restock_count: needRestock.length,
        kritis_count: forecasts.filter((f) => f.prioritas === 'Kritis').length,
        total_saran_tambah_pcs: totalSaranTambah,
        prioritas_utama_kategori: ringkasanKategori[0]?.nama_kategori || '-',
        mae: forecasts[0]?.mae ?? 1.122,
        rmse: forecasts[0]?.rmse ?? 1.629,
      },
      ringkasan_kategori: ringkasanKategori,
    };
  }

  return {
    async getRecommendations(req, res) {
      const periodeLabel =
        (typeof req.query.periode_label === 'string' && req.query.periode_label.trim()) ||
        getIsoWeekPeriodeLabel();
      const statusFilter =
        typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';

      const allForecasts = await repo.getRestockRecommendations();
      const { kpis, ringkasan_kategori: ringkasanKategori } = summarizeForecasts(allForecasts);

      let narrative = await repo.getCachedWeeklyNarrative(periodeLabel);
      let cacheHit = Boolean(narrative);

      if (!narrative) {
        const generated = await aiBridge.generateRestockNarrative({
          periodeLabel,
          items: allForecasts,
          preferLocalLlm: false,
        });
        narrative = await repo.saveWeeklyNarrative(generated);
        cacheHit = false;
      }

      const filteredForecasts = statusFilter
        ? allForecasts.filter((f) => f.status_stok.toLowerCase() === statusFilter)
        : allForecasts;

      res.status(200).json({
        success: true,
        data: {
          periode_label: periodeLabel,
          kpis,
          ringkasan_kategori: ringkasanKategori,
          narrative: {
            ...narrative,
            cache_hit: cacheHit,
          },
          items: filteredForecasts,
        },
      });
    },

    async generateNarrative(req, res) {
      const body = req.body || {};
      assertPrivacySafeObject(body);

      const periodeLabel =
        (typeof body.periode_label === 'string' && body.periode_label.trim()) ||
        getIsoWeekPeriodeLabel();
      const forceRefresh = Boolean(body.force_refresh ?? true);

      if (!forceRefresh) {
        const cached = await repo.getCachedWeeklyNarrative(periodeLabel);
        if (cached) {
          return res.status(200).json({
            success: true,
            message: 'Narasi restock mingguan dimuat dari cache database.',
            data: { ...cached, cache_hit: true },
          });
        }
      }

      if (refreshCooldownMs > 0 && Date.now() - lastForceRefreshMs < refreshCooldownMs) {
        const cached = await repo.getCachedWeeklyNarrative(periodeLabel);
        if (cached) {
          return res.status(200).json({
            success: true,
            message: 'Menggunakan cache mingguan untuk menghemat kuota API LLM.',
            data: { ...cached, cache_hit: true, rate_limited_cooldown: true },
          });
        }
        throw new AppError(
          429,
          'Permintaan pembaruan insight terlalu cepat. Coba lagi beberapa saat lagi.',
          'RATE_LIMITED',
        );
      }

      const forecasts = Array.isArray(body.items) && body.items.length > 0
        ? body.items
        : await repo.getRestockRecommendations();

      lastForceRefreshMs = Date.now();
      const generated = await aiBridge.generateRestockNarrative({
        periodeLabel,
        items: forecasts,
        preferLocalLlm: Boolean(body.prefer_local_llm),
      });

      const saved = await repo.saveWeeklyNarrative(generated);
      return res.status(200).json({
        success: true,
        message:
          generated.sumber === 'FALLBACK_RULE'
            ? 'Narasi dibuat menggunakan mekanisme fallback berbasis aturan.'
            : 'Narasi rekomendasi restock AI berhasil diperbarui dan disimpan ke cache mingguan.',
        data: {
          ...saved,
          fallback_reason: generated.fallback_reason || null,
          cache_hit: false,
        },
      });
    },
  };
}
