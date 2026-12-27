/**
 * Lightweight, bounded in-memory TTL cache with singleflight in-flight deduplication
 * for public, non-personalized data only.
 * Never store user-specific recommendations, auth responses, chat, or appointments here.
 */
class MemoryTTLCache {
  constructor({ maxEntries = 300, defaultTtlMs = 30_000 } = {}) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
    this.store = new Map();
    this.inflight = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.misses += 1;
      return undefined;
    }
    // Refresh recency for lightweight LRU behavior
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return entry.value;
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + Math.max(1000, Number(ttlMs) || this.defaultTtlMs),
    });
  }

  /**
   * Singleflight cache lookup: collapses concurrent cold misses into 1 DB call.
   * Invalidations bump `generation` so a stale in-flight query cannot repopulate after a write.
   */
  async getOrLoad(key, loader, ttlMs = this.defaultTtlMs, { shouldCache = () => true } = {}) {
    const hit = this.get(key);
    if (hit !== undefined) {
      return { value: hit, cacheStatus: "HIT" };
    }

    if (this.inflight.has(key)) {
      const shared = await this.inflight.get(key);
      return { value: shared, cacheStatus: "COALESCED" };
    }

    const startGen = this.generation;
    const promise = Promise.resolve()
      .then(() => loader())
      .then((value) => {
        if (this.generation === startGen && shouldCache(value)) {
          this.set(key, value, ttlMs);
        }
        return value;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    const value = await promise;
    return { value, cacheStatus: "MISS" };
  }

  del(key) {
    this.store.delete(key);
    this.generation += 1;
  }

  invalidatePrefix(prefix) {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
    this.generation += 1;
  }

  clear() {
    this.store.clear();
    this.inflight.clear();
    this.generation += 1;
  }

  getStats() {
    return {
      size: this.store.size,
      inflight: this.inflight.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
    };
  }
}

MemoryTTLCache.prototype.generation = 0;

const publicCache = new MemoryTTLCache({
  maxEntries: 300,
  defaultTtlMs: 30_000,
});

const buildCanonicalCacheKey = (prefix, obj = {}) => {
  const keys = Object.keys(obj).sort();
  const pairs = keys
    .filter((k) => obj[k] !== undefined && obj[k] !== "")
    .map((k) => `${k}=${String(obj[k])}`);
  return `${prefix}:${pairs.join("&")}`;
};

const invalidatePublicPropertyCaches = (propertyId = null) => {
  publicCache.invalidatePrefix("properties:list");
  publicCache.invalidatePrefix("recommendations:trending");
  if (propertyId) {
    publicCache.del(`properties:detail:${String(propertyId)}`);
  } else {
    publicCache.invalidatePrefix("properties:detail:");
  }
};

module.exports = {
  MemoryTTLCache,
  publicCache,
  buildCanonicalCacheKey,
  invalidatePublicPropertyCaches,
};
