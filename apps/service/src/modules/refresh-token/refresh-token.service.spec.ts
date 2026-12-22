import { Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { RefreshTokenEntity } from '../../entities/refresh-token.entity';
import { hashToken } from '../../shared/helpers';
import { RefreshTokenService } from './refresh-token.service';
import { JwtSessionCacheService } from './jwt-session-cache.service';

const ROTATION_GRACE_WINDOW_MS = 5_000;
const MAX_LINEAGE_DEPTH = 10;

const TEST_USER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222';
const OLD_JTI = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SUCCESSOR_JTI = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const RAW_TOKEN = 'header.payload.valid-refresh-token';
const TAMPERED_TOKEN = 'header.payload.tampered-refresh-token';

function buildTokenRecord(overrides: Partial<RefreshTokenEntity> = {}): RefreshTokenEntity {
  const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  return {
    id: 'record-id-1',
    userId: TEST_USER_ID,
    jti: OLD_JTI,
    tokenHash: hashToken(RAW_TOKEN),
    expiresAt: future,
    isRevoked: false,
    replacedByJti: null,
    revokedAt: null,
    revokedReason: null,
    createdAt: new Date(),
    userAgent: null,
    ipAddress: null,
    ...overrides,
  };
}

describe('RefreshTokenService', () => {
  let service: RefreshTokenService;
  let refreshRepo: {
    manager: { transaction: jest.Mock };
    query: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
  };
  let manager: {
    query: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let jwtService: {
    verify: jest.Mock;
    sign: jest.Mock;
  };
  let configService: {
    getOrThrow: jest.Mock;
  };
  let jwtSessionCache: {
    invalidateByJti: jest.Mock;
    invalidateByUserId: jest.Mock;
  };
  let txResult: unknown;
  let txError: unknown;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);

    txResult = undefined;
    txError = undefined;

    manager = {
      query: jest.fn().mockResolvedValue([{ id: TEST_USER_ID }]),
      findOne: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      create: jest.fn((_entity: unknown, data: Record<string, unknown>) => ({ ...data })),
      save: jest.fn().mockResolvedValue(undefined),
    };

    refreshRepo = {
      manager: {
        transaction: jest.fn(async (cb: (em: typeof manager) => Promise<unknown>) => {
          try {
            txResult = await cb(manager);
            return txResult;
          } catch (err) {
            txError = err;
            throw err;
          }
        }),
      },
      query: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
    };

    jwtService = {
      verify: jest.fn().mockReturnValue({
        sub: TEST_USER_ID,
        role: 'USER',
        jti: OLD_JTI,
      }),
      sign: jest.fn((_payload: unknown, options?: { expiresIn?: string }) =>
        options?.expiresIn === '15m' ? 'signed-access-token' : 'signed-refresh-token',
      ),
    };

    configService = {
      getOrThrow: jest.fn((key: string) => {
        if (key === 'JWT_REFRESH_SECRET') return 'refresh-secret';
        if (key === 'JWT_ACCESS_SECRET') return 'access-secret';
        throw new Error(`Unexpected config key: ${key}`);
      }),
    };

    jwtSessionCache = {
      invalidateByJti: jest.fn(),
      invalidateByUserId: jest.fn(),
    };

    service = new RefreshTokenService(
      refreshRepo as unknown as Repository<RefreshTokenEntity>,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
      jwtSessionCache as unknown as JwtSessionCacheService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('validateAndRotate', () => {
    it('1. commits all-session revocation before throwing UnauthorizedException on revoked reuse outside grace window', async () => {
      const tokenRecord = buildTokenRecord({
        isRevoked: true,
        replacedByJti: null,
        revokedAt: new Date(Date.now() - 60_000),
      });
      manager.findOne.mockResolvedValueOnce(tokenRecord);

      await expect(service.validateAndRotate({ rawToken: RAW_TOKEN })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(manager.update).toHaveBeenCalledWith(
        RefreshTokenEntity,
        { userId: tokenRecord.userId, isRevoked: false },
        {
          isRevoked: true,
          revokedAt: expect.any(Date),
          revokedReason: 'reuse_or_security',
        },
      );
      expect(txError).toBeUndefined();
      expect(txResult).toEqual({ status: 'reuse_detected' });
      expect(jwtSessionCache.invalidateByUserId).toHaveBeenCalledWith(TEST_USER_ID);
    });

    it('2. revokes all sessions when revoked token with live successor is replayed after the 5s grace window', async () => {
      const tokenRecord = buildTokenRecord({
        isRevoked: true,
        replacedByJti: SUCCESSOR_JTI,
        revokedAt: new Date(Date.now() - (ROTATION_GRACE_WINDOW_MS + 1_000)),
      });
      manager.findOne.mockResolvedValueOnce(tokenRecord);

      await expect(service.validateAndRotate({ rawToken: RAW_TOKEN })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(manager.findOne).toHaveBeenCalledTimes(1);
      expect(manager.update).toHaveBeenCalledWith(
        RefreshTokenEntity,
        { userId: tokenRecord.userId, isRevoked: false },
        {
          isRevoked: true,
          revokedAt: expect.any(Date),
          revokedReason: 'reuse_or_security',
        },
      );
      expect(txError).toBeUndefined();
      expect(txResult).toEqual({ status: 'reuse_detected' });
      expect(jwtSessionCache.invalidateByUserId).toHaveBeenCalledWith(TEST_USER_ID);
    });

    it('3. returns idempotent grace access token when revokedAt is within 5s, successor is live, and tokenHash matches', async () => {
      const tokenRecord = buildTokenRecord({
        isRevoked: true,
        replacedByJti: SUCCESSOR_JTI,
        revokedAt: new Date(Date.now() - 2_000),
      });
      const successorRecord = buildTokenRecord({
        id: 'record-id-2',
        jti: SUCCESSOR_JTI,
        isRevoked: false,
        expiresAt: new Date(Date.now() + 60_000),
      });
      manager.findOne.mockResolvedValueOnce(tokenRecord).mockResolvedValueOnce(successorRecord);

      const result = await service.validateAndRotate({ rawToken: RAW_TOKEN });

      expect(result).toEqual({
        accessToken: 'signed-access-token',
        refreshToken: '',
        jti: SUCCESSOR_JTI,
        skipCookie: true,
      });
      expect(manager.update).not.toHaveBeenCalled();
      expect(manager.save).not.toHaveBeenCalled();
      expect(jwtService.sign).toHaveBeenCalledWith(
        { sub: TEST_USER_ID, role: 'USER', jti: SUCCESSOR_JTI },
        { secret: 'access-secret', expiresIn: '15m' },
      );
      expect(txResult).toEqual({
        status: 'grace',
        tokenPair: result,
      });
    });

    it('4. rejects tampered rawToken inside the grace window without issuing a grace token or revoking sessions', async () => {
      const tokenRecord = buildTokenRecord({
        isRevoked: true,
        replacedByJti: SUCCESSOR_JTI,
        revokedAt: new Date(Date.now() - 1_000),
        tokenHash: hashToken(RAW_TOKEN),
      });
      manager.findOne.mockResolvedValueOnce(tokenRecord);

      await expect(service.validateAndRotate({ rawToken: TAMPERED_TOKEN })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(jwtService.sign).not.toHaveBeenCalled();
      expect(manager.update).not.toHaveBeenCalled();
      expect(manager.findOne).toHaveBeenCalledTimes(1);
      expect(txError).toBeUndefined();
      expect(txResult).toEqual({ status: 'invalid' });
    });

    it('5. rejects when tokenRecord.userId does not match payload.sub', async () => {
      const tokenRecord = buildTokenRecord({
        userId: OTHER_USER_ID,
      });
      manager.findOne.mockResolvedValueOnce(tokenRecord);

      await expect(service.validateAndRotate({ rawToken: RAW_TOKEN })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(manager.update).not.toHaveBeenCalled();
      expect(manager.save).not.toHaveBeenCalled();
      expect(txError).toBeUndefined();
      expect(txResult).toEqual({ status: 'invalid' });
    });

    it('6. commits expiry revocation before throwing UnauthorizedException for expired token', async () => {
      const tokenRecord = buildTokenRecord({
        isRevoked: false,
        expiresAt: new Date(Date.now() - 1_000),
      });
      manager.findOne.mockResolvedValueOnce(tokenRecord);

      await expect(service.validateAndRotate({ rawToken: RAW_TOKEN })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(manager.update).toHaveBeenCalledWith(RefreshTokenEntity, tokenRecord.id, {
        isRevoked: true,
        revokedAt: expect.any(Date),
        revokedReason: 'expired',
      });
      expect(txError).toBeUndefined();
      expect(txResult).toEqual({ status: 'expired' });
    });

    it('7. locks active non-deleted user and rejects when user is inactive or soft-deleted', async () => {
      manager.query.mockResolvedValueOnce([]);

      await expect(service.validateAndRotate({ rawToken: RAW_TOKEN })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(manager.query).toHaveBeenCalledWith(
        'SELECT id FROM users WHERE id = $1 AND is_active = true AND deleted_at IS NULL FOR UPDATE',
        [TEST_USER_ID],
      );
      expect(manager.findOne).not.toHaveBeenCalled();
      expect(txError).toBeUndefined();
      expect(txResult).toEqual({ status: 'user_inactive' });
    });

    it('8. verifies token hash, revokes presented token with rotated lineage, saves new hashed token, and returns new TokenPair', async () => {
      const tokenRecord = buildTokenRecord();
      manager.findOne.mockResolvedValueOnce(tokenRecord);

      const result = await service.validateAndRotate({
        rawToken: RAW_TOKEN,
        userAgent: 'Jest/1.0',
        ipAddress: '127.0.0.1',
      });

      expect(result.accessToken).toBe('signed-access-token');
      expect(result.refreshToken).toBe('signed-refresh-token');
      expect(result.jti).toBeTruthy();
      expect(result.jti).not.toBe(OLD_JTI);

      expect(manager.update).toHaveBeenCalledWith(
        RefreshTokenEntity,
        { jti: OLD_JTI },
        {
          isRevoked: true,
          revokedAt: expect.any(Date),
          replacedByJti: result.jti,
          revokedReason: 'rotated',
        },
      );
      expect(manager.create).toHaveBeenCalledWith(
        RefreshTokenEntity,
        expect.objectContaining({
          userId: TEST_USER_ID,
          jti: result.jti,
          tokenHash: hashToken('signed-refresh-token'),
          userAgent: 'Jest/1.0',
          ipAddress: '127.0.0.1',
        }),
      );
      expect(manager.save).toHaveBeenCalledTimes(1);
      expect(txResult).toEqual({ status: 'rotated', tokenPair: result });
    });
  });

  describe('findValidTokenRecord', () => {
    it('9a. resolves active leaf via a single cycle-guarded depth-capped recursive CTE query', async () => {
      refreshRepo.query.mockResolvedValueOnce([
        { jti: SUCCESSOR_JTI, user_id: TEST_USER_ID, is_revoked: false },
      ]);

      const result = await service.findValidTokenRecord(RAW_TOKEN);

      expect(result).toEqual({ userId: TEST_USER_ID, jti: SUCCESSOR_JTI });
      expect(refreshRepo.query).toHaveBeenCalledTimes(1);
      expect(refreshRepo.findOne).not.toHaveBeenCalled();

      const [sql, params] = refreshRepo.query.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain('WITH RECURSIVE');
      expect(sql).toContain('NOT rt.jti = ANY(l.path)');
      expect(sql).toMatch(/l\.depth\s*<\s*\$\d+/);
      expect(params).toEqual([OLD_JTI, TEST_USER_ID, MAX_LINEAGE_DEPTH]);
    });

    it('9b. throws UnauthorizedException when CTE returns no active non-revoked leaf', async () => {
      refreshRepo.query.mockResolvedValueOnce([
        { jti: SUCCESSOR_JTI, user_id: TEST_USER_ID, is_revoked: true },
      ]);

      await expect(service.findValidTokenRecord(RAW_TOKEN)).rejects.toThrow(UnauthorizedException);
    });

    it('9c. throws UnauthorizedException when CTE returns a row for a different user', async () => {
      refreshRepo.query.mockResolvedValueOnce([
        { jti: SUCCESSOR_JTI, user_id: OTHER_USER_ID, is_revoked: false },
      ]);

      await expect(service.findValidTokenRecord(RAW_TOKEN)).rejects.toThrow(UnauthorizedException);
    });

    it('9d. throws UnauthorizedException when CTE returns an empty result set', async () => {
      refreshRepo.query.mockResolvedValueOnce([]);

      await expect(service.findValidTokenRecord(RAW_TOKEN)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('cache invalidation', () => {
    it('invalidates cached session by jti on revokeByJti', async () => {
      await service.revokeByJti(OLD_JTI);

      expect(jwtSessionCache.invalidateByJti).toHaveBeenCalledWith(OLD_JTI);
    });

    it('invalidates all cached sessions for user on revokeAllUserTokens', async () => {
      await service.revokeAllUserTokens(TEST_USER_ID);

      expect(jwtSessionCache.invalidateByUserId).toHaveBeenCalledWith(TEST_USER_ID);
    });
  });
});
