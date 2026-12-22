import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';

import { EventsModule } from './events/events.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

import { User } from './entities/user.entity';
import { ProfileEntity } from './entities/profile.entity';
import { OtpCodeEntity } from './entities/otp-code.entity';
import { RefreshTokenEntity } from './entities/refresh-token.entity';
import { SkillEntity } from './entities/skill.entity';
import { ExperienceEntity } from './entities/experience.entity';
import { EducationEntity } from './entities/education.entity';
import { InteractionEntity } from './entities/interaction.entity';
import { SocialLinkEntity } from './entities/social-link.entity';
import { CompanyEntity } from './entities/company.entity';

import { AuthModule } from './modules/auth/auth.module';
import { UserModule } from './modules/user/user.module';
import { ProfileModule } from './modules/profile/profile.module';
import { StorageModule } from './modules/storage/storage.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { EducationModule } from './modules/education/education.module';
import { HealthModule } from './modules/health/health.module';

import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from './modules/auth/guards/roles.guard';

@Module({
  imports: [
    // ── Config ──────────────────────────────────────────────────────
    ConfigModule.forRoot({ isGlobal: true }),

    // ── Events ──────────────────────────────────────────────────────
    EventEmitterModule.forRoot(),
    EventsModule,

    // ── Rate Limiting ───────────────────────────────────────────────
    // Global rate limit: 100 requests per 60 seconds per IP
    // Individual routes can override this with @Throttle()
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),

    // ── Database ────────────────────────────────────────────────────
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        host: config.get<string>('DB_HOST', 'localhost'),
        port: Number(config.get('DB_PORT', 5432)),
        username: config.get<string>('DB_USER', 'postgres'),
        password: config.get<string>('DB_PASS', 'postgres'),
        database: config.get<string>('DB_NAME', 'profilehub'),
        ssl: config.get<string>('DB_SSL') === 'true' ? { rejectUnauthorized: false } : false,
        retryAttempts: 5,
        retryDelay: 3000,
        extra: {
          max: 20,
          min: 2,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 5000,
          keepAlive: true,
        },
        entities: [
          User,
          ProfileEntity,
          OtpCodeEntity,
          RefreshTokenEntity,
          SkillEntity,
          ExperienceEntity,
          EducationEntity,
          InteractionEntity,
          SocialLinkEntity,
          CompanyEntity,
        ],
        // IMPORTANT: Set to false in production and use migrations instead
        synchronize: false,
        logging: config.get('NODE_ENV') === 'development',
      }),
    }),

    // ── Feature Modules ─────────────────────────────────────────────
    AuthModule,
    UserModule,
    ProfileModule,
    StorageModule,
    CompaniesModule,
    EducationModule,
    HealthModule,
  ],
  providers: [
    // ── Global Pipe & Exception Filter (single registration) ────────
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    // ── Global Guards (order matters!) ──────────────────────────────
    // 1. ThrottlerGuard: rate-limit before hitting DB/JWT logic
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    // 2. JwtAuthGuard: protects ALL routes by default (use @Public() to opt out)
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    // 3. RolesGuard: enforces @Roles() decorator on protected routes
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
