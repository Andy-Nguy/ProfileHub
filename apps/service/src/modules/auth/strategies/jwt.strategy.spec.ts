import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import {
  JWT_SESSION_CACHE_MAX_SIZE,
  JWT_SESSION_CACHE_TTL_MS,
  JwtSessionCacheService,
} from '../../refresh-token/jwt-session-cache.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy & JwtSessionCacheService', () => {
  let strategy: JwtStrategy;
  let dataSource: { query: jest.Mock };
  let sessionCache: JwtSessionCacheService;

  const basePayload = {
    sub: '11111111-1111-4111-8111-111111111111',
    role: 'USER',
    jti: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  };

  const makeRow = (overrides: Record<string, unknown> = {}) => ({
    expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    is_revoked: false,
    revoked_reason: null,
    replaced_by_jti: null,
    id: basePayload.sub,
    email: 'john@example.com',
    username: 'john_doe',
    role: 'USER',
    is_active: true,
    deleted_at: null,
    ...overrides,
  });

  beforeEach(() => {
    const config = {
      getOrThrow: jest.fn().mockReturnValue('test-access-secret'),
    } as unknown as ConfigService;

    dataSource = {
      query: jest.fn(),
    };

    sessionCache = new JwtSessionCacheService();
    strategy = new JwtStrategy(config, dataSource as unknown as DataSource, sessionCache);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('validates session and user with 1 single JOIN query and caches result for 30s', async () => {
    dataSource.query.mockResolvedValueOnce([makeRow()]);

    const first = await strategy.validate(basePayload);
    const second = await strategy.validate(basePayload);

    expect(first).toEqual({
      id: basePayload.sub,
      email: 'john@example.com',
      username: 'john_doe',
      role: 'USER',
    });
    expect(second).toEqual(first);
    expect(dataSource.query).toHaveBeenCalledTimes(1);
    expect(dataSource.query.mock.calls[0][0]).toContain('INNER JOIN users');
    expect(dataSource.query.mock.calls[0][1]).toEqual([basePayload.jti, basePayload.sub]);
  });

  it('re-queries after TTL expires or after invalidation', async () => {
    jest.useFakeTimers();
    dataSource.query.mockResolvedValue([makeRow()]);

    await strategy.validate(basePayload);
    expect(dataSource.query).toHaveBeenCalledTimes(1);

    sessionCache.invalidateByJti(basePayload.jti);
    await strategy.validate(basePayload);
    expect(dataSource.query).toHaveBeenCalledTimes(2);

    jest.advanceTimersByTime(JWT_SESSION_CACHE_TTL_MS + 1);
    await strategy.validate(basePayload);
    expect(dataSource.query).toHaveBeenCalledTimes(3);
  });

  it('allows rotated revoked session lineage but rejects logout/security revoked sessions', async () => {
    dataSource.query
      .mockResolvedValueOnce([makeRow({ is_revoked: true, revoked_reason: 'rotated' })])
      .mockResolvedValueOnce([
        makeRow({ is_revoked: true, revoked_reason: 'logout', replaced_by_jti: null }),
      ]);

    const rotatedUser = await strategy.validate(basePayload);
    expect(rotatedUser.id).toBe(basePayload.sub);

    sessionCache.invalidateByJti(basePayload.jti);
    await expect(strategy.validate(basePayload)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects inactive or soft-deleted users', async () => {
    dataSource.query
      .mockResolvedValueOnce([makeRow({ is_active: false })])
      .mockResolvedValueOnce([makeRow({ deleted_at: new Date().toISOString() })]);

    await expect(strategy.validate(basePayload)).rejects.toThrow(UnauthorizedException);
    await expect(strategy.validate(basePayload)).rejects.toThrow(UnauthorizedException);
  });

  it('bounds cache size to JWT_SESSION_CACHE_MAX_SIZE', () => {
    const future = new Date(Date.now() + 60_000);
    for (let i = 0; i < JWT_SESSION_CACHE_MAX_SIZE + 50; i += 1) {
      sessionCache.set(
        `jti-${i}`,
        { id: `user-${i}`, email: `u${i}@example.com`, username: `u${i}`, role: 'USER' },
        future,
      );
    }

    expect(sessionCache.size()).toBe(JWT_SESSION_CACHE_MAX_SIZE);
    expect(sessionCache.get('jti-0')).toBeNull();
    expect(sessionCache.get(`jti-${JWT_SESSION_CACHE_MAX_SIZE + 49}`)).not.toBeNull();
  });
});
