export function createAnalyticsController(repo) {
  return {
    async getSummary(_req, res) {
      const summary = await repo.getAnalyticsSummary();
      res.status(200).json({
        success: true,
        data: summary,
      });
    },
  };
}
