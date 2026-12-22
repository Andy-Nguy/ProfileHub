import { Injectable } from '@nestjs/common';

export const JWT_SESSION_CACHE_TTL_MS = 30_000;
export const JWT_SESSION_CACHE_MAX_SIZE = 1_000;

export interface CachedJwtUser {
  id: string;
  email: string;
  username: string;
  role: string;
}

interface CacheEntry {
  user: CachedJwtUser;
  expiresAt: number;
}

/**
 * Bounded in-memory TTL cache for validated JWT sessions.
 *
 * Keeps JwtStrategy.validate down to 0 DB queries on warm requests within 30s
 * (and 1 single JOIN query on cache miss), while allowing immediate invalidation
 * on logout or security revocations.
 */
@Injectable()
export class JwtSessionCacheService {
  private readonly cache = new Map<string, CacheEntry>();

  get(jti: string): CachedJwtUser | null {
    const entry = this.cache.get(jti);
    if (!entry) {
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(jti);
      return null;
    }

    // Refresh insertion order for LRU-like eviction when the cache is full.
    this.cache.delete(jti);
    this.cache.set(jti, entry);
    return entry.user;
  }

  set(jti: string, user: CachedJwtUser, sessionExpiresAt?: Date): void {
    const now = Date.now();
    const ttlExpiresAt = now + JWT_SESSION_CACHE_TTL_MS;
    const expiresAt = sessionExpiresAt
      ? Math.min(ttlExpiresAt, sessionExpiresAt.getTime())
      : ttlExpiresAt;

    if (expiresAt <= now) {
      return;
    }

    if (this.cache.has(jti)) {
      this.cache.delete(jti);
    } else if (this.cache.size >= JWT_SESSION_CACHE_MAX_SIZE) {
      this.pruneExpired(now);
      if (this.cache.size >= JWT_SESSION_CACHE_MAX_SIZE) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey !== undefined) {
          this.cache.delete(oldestKey);
        }
      }
    }

    this.cache.set(jti, { user, expiresAt });
  }

  invalidateByJti(jti: string): void {
    this.cache.delete(jti);
  }

  invalidateByUserId(userId: string): void {
    for (const [jti, entry] of this.cache.entries()) {
      if (entry.user.id === userId) {
        this.cache.delete(jti);
      }
    }
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }

  private pruneExpired(now: number): void {
    for (const [jti, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(jti);
      }
    }
  }
}
