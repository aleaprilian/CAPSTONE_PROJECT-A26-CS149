import { validateAnalyticsQuery } from '../utils/mutationValidation.js';

export function createAnalyticsController(repo) {
  return {
    async getSummary(req, res) {
      const bundle =
        typeof repo.getSettingsBundle === 'function' ? await repo.getSettingsBundle() : null;
      const activeChannels = bundle?.toko?.kanalAktif || [];
      const filters = validateAnalyticsQuery(req.query || {}, activeChannels);
      const summary = await repo.getAnalyticsSummary(filters);
      res.status(200).json({
        success: true,
        data: summary,
      });
    },
  };
}
