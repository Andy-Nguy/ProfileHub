import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import {
  CachedJwtUser,
  JwtSessionCacheService,
} from '../../refresh-token/jwt-session-cache.service';

/**
 * JWT payload shape embedded in access tokens.
 */
export interface JwtPayload {
  sub: string; // user ID
  role: string; // user role
  jti: string; // JWT ID
}

interface SessionJoinRow {
  expires_at: Date | string;
  is_revoked: boolean;
  revoked_reason: string | null;
  replaced_by_jti: string | null;
  id: string;
  email: string;
  username: string;
  role: string;
  is_active: boolean;
  deleted_at: Date | string | null;
}

/**
 * Passport JWT strategy for access token validation.
 *
 * Security & performance decisions:
 * - Extracts JWT from Authorization Bearer header (not cookies)
 * - Uses a bounded 30s TTL in-memory cache (invalidated on logout/security revoke)
 * - On cache miss, validates BOTH session (JTI) AND user in 1 single JOIN query
 * - Uses a SEPARATE secret from the refresh token secret
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly dataSource: DataSource,
    private readonly sessionCache: JwtSessionCacheService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  /**
   * Called after JWT signature verification.
   * Validates the user still exists, is active, and the session is valid.
   * Returned value is attached to `request.user`.
   */
  async validate(payload: JwtPayload): Promise<CachedJwtUser> {
    const cached = this.sessionCache.get(payload.jti);
    if (cached && cached.id === payload.sub) {
      return cached;
    }

    const rows = await this.dataSource.query<SessionJoinRow[]>(
      `
      SELECT
        rt.expires_at,
        rt.is_revoked,
        rt.revoked_reason,
        rt.replaced_by_jti,
        u.id,
        u.email,
        u.username,
        u.role,
        u.is_active,
        u.deleted_at
      FROM refresh_tokens rt
      INNER JOIN users u ON u.id = rt.user_id
      WHERE rt.jti = $1 AND rt.user_id = $2
      LIMIT 1
      `,
      [payload.jti, payload.sub],
    );

    const row = rows?.[0];
    const expiresAt = row ? new Date(row.expires_at) : null;

    if (!row || !expiresAt || new Date() > expiresAt) {
      throw new UnauthorizedException('Session expired or revoked');
    }

    // Rotation revokes the presented refresh row but the access token with the
    // same jti must remain valid until its own expiry. Otherwise a refresh that
    // races login (or React Strict Mode double-mount) immediately 401s /auth/me
    // and the client kicks the user out. Logout / reuse do not set lineage.
    if (row.is_revoked) {
      const rotated = row.revoked_reason === 'rotated' || Boolean(row.replaced_by_jti);
      if (!rotated) {
        throw new UnauthorizedException('Session expired or revoked');
      }
    }

    if (!row.is_active || row.deleted_at !== null) {
      throw new UnauthorizedException('User not found or deactivated');
    }

    const user: CachedJwtUser = {
      id: row.id,
      email: row.email,
      username: row.username,
      role: row.role,
    };

    this.sessionCache.set(payload.jti, user, expiresAt);
    return user;
  }
}
