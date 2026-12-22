import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { RefreshTokenEntity } from '../../entities/refresh-token.entity';
import { RefreshTokenService } from './refresh-token.service';
import { JwtSessionCacheService } from './jwt-session-cache.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([RefreshTokenEntity]),
    JwtModule.register({}), // secrets provided at sign/verify time
  ],
  providers: [RefreshTokenService, JwtSessionCacheService],
  exports: [RefreshTokenService, JwtSessionCacheService],
})
export class RefreshTokenModule {}
