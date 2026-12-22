import * as path from 'path';
import * as tsConfigPaths from 'tsconfig-paths';
import { Logger } from '@nestjs/common';

const bootstrapLogger = new Logger('Bootstrap');

// Register path mappings at runtime so Node.js can resolve them
const isCompiled = __dirname.includes(path.join('dist', 'apps', 'service'));
if (isCompiled) {
  const distRoot = path.resolve(__dirname, '../../..'); // dist/apps/service
  tsConfigPaths.register({
    baseUrl: distRoot,
    paths: {
      '@profilehub/types': ['libs/shared/types/types'],
    },
  });
} else {
  try {
    const tsconfigBase = require('../../../tsconfig.base.json');
    tsConfigPaths.register({
      baseUrl: path.resolve(__dirname, '../../..'),
      paths: tsconfigBase.compilerOptions.paths,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    bootstrapLogger.warn(`Failed to register tsconfig path aliases: ${message}`);
  }
}

import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const isProduction = process.env.NODE_ENV === 'production';

  // ── Trust Proxy ─────────────────────────────────────────────────────
  if (isProduction) {
    app.set('trust proxy', 1);
  }

  // ── Security Headers ────────────────────────────────────────────────
  app.use(helmet());

  // ── Global Prefix ───────────────────────────────────────────────────
  app.setGlobalPrefix('api');

  // ── Cookie Parser ───────────────────────────────────────────────────
  // Required for reading refresh tokens from httpOnly cookies
  app.use(cookieParser());

  // ── CORS ────────────────────────────────────────────────────────────
  const allowedOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : false,
    credentials: true, // Required for cookies to be sent cross-origin
  });

  // ── Swagger Configuration (non-production only) ─────────────────────
  if (!isProduction) {
    const config = new DocumentBuilder()
      .setTitle('ProfileHub API')
      .setDescription('The official API documentation for ProfileHub service.')
      .setVersion('1.0')
      .addBearerAuth()
      .addCookieAuth('refresh_token')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
      customSiteTitle: 'ProfileHub API Docs',
    });
  }

  // ── Graceful Shutdown ───────────────────────────────────────────────
  app.enableShutdownHooks();

  // ── Start Server ────────────────────────────────────────────────────
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  bootstrapLogger.log(`ProfileHub service running on http://localhost:${port}/api`);
  if (!isProduction) {
    bootstrapLogger.log(`Swagger documentation available at http://localhost:${port}/api/docs`);
  }
}

bootstrap();
