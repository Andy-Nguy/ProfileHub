import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RefreshTokenEntity } from '../../entities/refresh-token.entity';
import { hashToken, verifyToken, generateJti } from '../../shared/helpers';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { JwtSessionCacheService } from './jwt-session-cache.service';

const ROTATION_GRACE_WINDOW_MS = 5_000;
const MAX_LINEAGE_DEPTH = 10;

interface TokenPair {
  accessToken: string;
  refreshToken: string;
  jti: string;
  skipCookie?: boolean;
}

type RotationOutcome =
  | { status: 'rotated' | 'grace'; tokenPair: TokenPair }
  | {
      status: 'reuse_detected' | 'expired' | 'invalid' | 'not_found' | 'user_inactive';
    };

interface LineageRow {
  jti: string;
  user_id: string;
  is_revoked: boolean;
}

@Injectable()
export class RefreshTokenService {
  private readonly logger = new Logger(RefreshTokenService.name);

  constructor(
    @InjectRepository(RefreshTokenEntity)
    private readonly refreshRepo: Repository<RefreshTokenEntity>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly jwtSessionCache: JwtSessionCacheService,
  ) {}

  /**
   * Generate a new access + refresh token pair.
   *
   * Security design:
   * - Access token uses a separate secret and short TTL (15m)
   * - Refresh token uses a separate secret and longer TTL (7d)
   * - Both tokens embed the same JTI for correlation
   * - Only the SHA-256 hash of the refresh token is stored in DB
   */
  async generateTokenPair(userId: string, role: string): Promise<TokenPair> {
    const jti = generateJti();
    const payload: JwtPayload = { sub: userId, role, jti };

    const accessToken = this.signAccessToken(payload);
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: '7d',
    });

    return { accessToken, refreshToken, jti };
  }

  private signAccessToken(payload: JwtPayload): string {
    return this.jwtService.sign(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: '15m',
    });
  }

  /**
   * Persist a refresh token record in the database.
   * Stores ONLY the SHA-256 hash of the token — never the raw value.
   */
  async saveRefreshToken(params: {
    userId: string;
    jti: string;
    rawToken: string;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<void> {
    const tokenHash = hashToken(params.rawToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const record = this.refreshRepo.create({
      userId: params.userId,
      jti: params.jti,
      tokenHash,
      expiresAt,
      userAgent: params.userAgent ?? null,
      ipAddress: params.ipAddress ?? null,
    });

    await this.refreshRepo.save(record);
  }

  /**
   * Atomically validate the old refresh token and rotate to a new pair.
   *
   * WHY THIS IS A SINGLE TRANSACTION (Race Condition Fix):
   * -------------------------------------------------------
   * Previously, validateRefreshToken() ran OUTSIDE the transaction, and
   * rotateRefreshToken() ran inside one. This created a race window:
   *
   *   Thread A: validate(token) ✓  ← token still valid
   *   Thread B: validate(token) ✓  ← token still valid (race!)
   *   Thread A: rotate() → revoke old, save new ✓
   *   Thread B: rotate() → old token already revoked → "TOKEN REUSE!" → revoke ALL
   *
   * By merging both into one transaction with a FOR UPDATE lock on the user row,
   * Thread B is serialized to wait, then sees the token is already revoked and
   * returns 401 cleanly — without triggering the nuclear "revoke all sessions".
   *
   * Security checks (in order):
   * 1. Verify JWT signature with refresh secret (outside transaction)
   * 2. Acquire FOR UPDATE lock on active, non-deleted user row
   * 3. Look up token record by JTI
   * 4. Verify ownership (userId === payload.sub) and SHA-256 token hash BEFORE checking revocation
   * 5. If revoked → allow idempotent grace refresh within 5s for live unexpired successor;
   *    otherwise revoke ALL sessions and commit before throwing UnauthorizedException
   * 6. If expired → revoke this token with reason 'expired' and commit before throwing
   * 7. Revoke old token + save new token atomically
   *
   * NOTE: Error outcomes are RETURNED (never thrown) from the transaction callback so
   * PostgreSQL commits reuse/expiry revocations before UnauthorizedException is raised.
   */
  async validateAndRotate(params: {
    rawToken: string;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<TokenPair> {
    // Step 1: Verify JWT signature BEFORE entering the transaction.
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(params.rawToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const outcome = await this.refreshRepo.manager.transaction<RotationOutcome>(async (manager) => {
      // Step 2: Lock active, non-deleted user row.
      const userResult = await manager.query(
        'SELECT id FROM users WHERE id = $1 AND is_active = true AND deleted_at IS NULL FOR UPDATE',
        [payload.sub],
      );
      if (userResult.length === 0) {
        return { status: 'user_inactive' };
      }

      // Step 3: Look up token record by JTI.
      const tokenRecord = await manager.findOne(RefreshTokenEntity, {
        where: { jti: payload.jti },
      });
      if (!tokenRecord) {
        return { status: 'not_found' };
      }

      // Step 4: Verify ownership and raw token hash BEFORE checking revocation state.
      if (
        tokenRecord.userId !== payload.sub ||
        !verifyToken(params.rawToken, tokenRecord.tokenHash)
      ) {
        return { status: 'invalid' };
      }

      // Step 5: Revoked token — distinguish short rotation grace window from theft.
      if (tokenRecord.isRevoked) {
        const withinGraceWindow =
          Boolean(tokenRecord.replacedByJti) &&
          tokenRecord.revokedAt != null &&
          Date.now() - new Date(tokenRecord.revokedAt).getTime() <= ROTATION_GRACE_WINDOW_MS;

        if (withinGraceWindow && tokenRecord.replacedByJti) {
          const successor = await manager.findOne(RefreshTokenEntity, {
            where: { jti: tokenRecord.replacedByJti, isRevoked: false },
          });

          if (successor && new Date(successor.expiresAt) > new Date()) {
            this.logger.debug(
              `Idempotent refresh within grace window for user ${tokenRecord.userId}`,
            );
            return {
              status: 'grace',
              tokenPair: {
                accessToken: this.signAccessToken({
                  sub: payload.sub,
                  role: payload.role,
                  jti: successor.jti,
                }),
                refreshToken: '',
                jti: successor.jti,
                skipCookie: true,
              },
            };
          }
        }

        this.logger.warn(
          `⚠️  Genuine revoked refresh token reuse detected for user ${tokenRecord.userId}. Revoking all tokens.`,
        );
        await manager.update(
          RefreshTokenEntity,
          { userId: tokenRecord.userId, isRevoked: false },
          {
            isRevoked: true,
            revokedAt: new Date(),
            revokedReason: 'reuse_or_security',
          },
        );
        return { status: 'reuse_detected' };
      }

      // Step 6: Expired token — commit revocation before throwing.
      if (new Date() > new Date(tokenRecord.expiresAt)) {
        await manager.update(RefreshTokenEntity, tokenRecord.id, {
          isRevoked: true,
          revokedAt: new Date(),
          revokedReason: 'expired',
        });
        return { status: 'expired' };
      }

      // Step 7a: Generate new token pair.
      const tokenPair = await this.generateTokenPair(payload.sub, payload.role);
      const newTokenHash = hashToken(tokenPair.refreshToken);
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      // Step 7b: Revoke ONLY the presented token and record lineage.
      await manager.update(
        RefreshTokenEntity,
        { jti: payload.jti },
        {
          isRevoked: true,
          revokedAt: new Date(),
          replacedByJti: tokenPair.jti,
          revokedReason: 'rotated',
        },
      );

      // Step 7c: Save the new token record.
      const newRecord = manager.create(RefreshTokenEntity, {
        userId: payload.sub,
        jti: tokenPair.jti,
        tokenHash: newTokenHash,
        expiresAt,
        userAgent: params.userAgent ?? null,
        ipAddress: params.ipAddress ?? null,
      });
      await manager.save(newRecord);

      return { status: 'rotated', tokenPair };
    });

    // Throw AFTER the transaction has committed so revocations persist in PostgreSQL.
    switch (outcome.status) {
      case 'rotated':
      case 'grace':
        return outcome.tokenPair;
      case 'user_inactive':
        this.jwtSessionCache.invalidateByUserId(payload.sub);
        throw new UnauthorizedException('User account is inactive or not found');
      case 'not_found':
        throw new UnauthorizedException('Refresh token not found');
      case 'invalid':
        throw new UnauthorizedException('Invalid refresh token');
      case 'reuse_detected':
        this.jwtSessionCache.invalidateByUserId(payload.sub);
        throw new UnauthorizedException('Token reuse detected. All sessions invalidated.');
      case 'expired':
        throw new UnauthorizedException('Refresh token has expired');
    }
  }

  /**
   * Validate a refresh token (read-only — for logout only).
   * Resolves rotation lineage in a single cycle-guarded, depth-capped recursive CTE query.
   */
  async findValidTokenRecord(rawToken: string): Promise<{ userId: string; jti: string }> {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(rawToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const rows = await this.refreshRepo.query<LineageRow[]>(
      `
      WITH RECURSIVE lineage AS (
        SELECT jti, user_id, is_revoked, replaced_by_jti, ARRAY[jti] AS path, 1 AS depth
        FROM refresh_tokens
        WHERE jti = $1 AND user_id = $2
        UNION ALL
        SELECT rt.jti, rt.user_id, rt.is_revoked, rt.replaced_by_jti, l.path || rt.jti, l.depth + 1
        FROM refresh_tokens rt
        INNER JOIN lineage l ON rt.jti = l.replaced_by_jti
        WHERE l.is_revoked = true
          AND l.replaced_by_jti IS NOT NULL
          AND rt.user_id = l.user_id
          AND NOT rt.jti = ANY(l.path)
          AND l.depth < $3
      )
      SELECT jti, user_id, is_revoked
      FROM lineage
      ORDER BY depth DESC
      LIMIT 1
      `,
      [payload.jti, payload.sub, MAX_LINEAGE_DEPTH],
    );

    const row = rows?.[0];
    if (!row || row.is_revoked || row.user_id !== payload.sub) {
      throw new UnauthorizedException('Refresh token not found or already revoked');
    }

    return { userId: payload.sub, jti: row.jti };
  }

  /**
   * Revoke a single refresh token by JTI.
   */
  async revokeByJti(jti: string): Promise<void> {
    await this.refreshRepo.update(
      { jti },
      {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: 'logout',
      },
    );
    this.jwtSessionCache.invalidateByJti(jti);
  }

  /**
   * Revoke ALL refresh tokens for a user.
   * Used for security events (password change, account compromise, etc.)
   */
  async revokeAllUserTokens(userId: string): Promise<void> {
    await this.refreshRepo.update(
      { userId, isRevoked: false },
      {
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: 'reuse_or_security',
      },
    );
    this.jwtSessionCache.invalidateByUserId(userId);
  }
}
