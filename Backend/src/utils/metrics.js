const { publicCache } = require("./memoryCache");

const SLOW_REQUEST_MS = 500;
const startTimeMs = Date.now();

const state = {
  totalRequests: 0,
  status2xx: 0,
  status3xx: 0,
  status4xx: 0,
  status5xx: 0,
  slowRequests: 0,
  totalDurationMs: 0,
  maxDurationMs: 0,
};

const recordRequestMetric = (statusCode, durationMs) => {
  state.totalRequests += 1;
  if (statusCode >= 500) state.status5xx += 1;
  else if (statusCode >= 400) state.status4xx += 1;
  else if (statusCode >= 300) state.status3xx += 1;
  else state.status2xx += 1;

  if (Number.isFinite(durationMs) && durationMs >= 0) {
    state.totalDurationMs += durationMs;
    if (durationMs > state.maxDurationMs) state.maxDurationMs = durationMs;
    if (durationMs >= SLOW_REQUEST_MS) state.slowRequests += 1;
  }
};

const getMetricsSnapshot = () => {
  const mem = process.memoryUsage();
  const avgMs =
    state.totalRequests > 0
      ? Number((state.totalDurationMs / state.totalRequests).toFixed(2))
      : 0;
  const errorRatePct =
    state.totalRequests > 0
      ? Number(((state.status5xx / state.totalRequests) * 100).toFixed(2))
      : 0;

  return {
    uptimeSeconds: Math.floor((Date.now() - startTimeMs) / 1000),
    requests: {
      total: state.totalRequests,
      status2xx: state.status2xx,
      status3xx: state.status3xx,
      status4xx: state.status4xx,
      status5xx: state.status5xx,
      slowRequestsOver500ms: state.slowRequests,
      serverErrorRatePct: errorRatePct,
      avgDurationMs: avgMs,
      maxDurationMs: Number(state.maxDurationMs.toFixed(2)),
    },
    cache: publicCache.getStats(),
    memoryMb: {
      rss: Number((mem.rss / 1024 / 1024).toFixed(1)),
      heapUsed: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
      heapTotal: Number((mem.heapTotal / 1024 / 1024).toFixed(1)),
    },
  };
};

module.exports = {
  recordRequestMetric,
  getMetricsSnapshot,
};
