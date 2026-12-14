import { validateAnalyticsQuery } from '../utils/mutationValidation.js';

export function createAnalyticsController(repo) {
  return {
    async getSummary(req, res) {
      const filters = validateAnalyticsQuery(req.query || {});
      const summary = await repo.getAnalyticsSummary(filters);
      res.status(200).json({
        success: true,
        data: summary,
      });
    },
  };
}
