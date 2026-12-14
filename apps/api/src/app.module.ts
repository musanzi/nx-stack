import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AuthModule, createAuthenticationOptions } from './modules/auth';
import { DatabaseModule } from './modules/database';
import { ServeStaticModule } from '@nestjs/serve-static';
import { getUploadsPath } from './shared/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { MailerModule } from '@nestjs-modules/mailer';
import { CqrsModule } from '@nestjs/cqrs';
import { RolesModule } from './modules/roles';
import { UsersModule } from './modules/users';
import { StatsModule } from './modules/stats';
import { CacheManagerOptions, CacheModule } from '@nestjs/cache-manager';
import { createKeyv } from '@keyv/redis';
import { Keyv } from 'keyv';
import { KeyvCacheableMemory } from 'cacheable';
import { HealthModule } from './modules/health';
import { ApiExceptionFilter } from './shared/filters';
import { ApiResponseInterceptor } from './shared/interceptors';

@Module({
  imports: [
    CqrsModule.forRoot(),
    ConfigModule.forRoot({
      envFilePath: '../../.env',
      isGlobal: true
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createAuthenticationOptions
    }),
    AuthorizationModule.forRoot(),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60000, limit: 50 }]
    }),
    CacheModule.registerAsync({
      inject: [ConfigService],
      isGlobal: true,
      useFactory: async (configService: ConfigService) => ({
        ttl: 60000,
        stores: [
          new Keyv({
            store: new KeyvCacheableMemory({ ttl: 60000, lruSize: 5000 })
          }),
          createKeyv(configService.get('REDIS_URL'))
        ] as unknown as CacheManagerOptions['stores']
      })
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        transport: {
          target: 'pino-pretty',
          options: {
            singleLine: true,
            colorize: true
          }
        }
      }
    }),
    ServeStaticModule.forRoot({
      rootPath: getUploadsPath(),
      serveRoot: '/uploads'
    }),
    MailerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        transport: {
          host: config.get('MAIL_HOST'),
          port: +config.get('MAIL_PORT'),
          auth: config.get('MAIL_USERNAME')
            ? { user: config.get('MAIL_USERNAME'), pass: config.get('MAIL_PASSWORD') }
            : undefined
        },
        defaults: {
          from:
            config.get('MAIL_FROM') || `nx-stack Support <${config.get('MAIL_USERNAME') || 'support@nx-stack.local'}>`
        }
      })
    }),
    HealthModule,
    DatabaseModule,
    AuthModule,
    UsersModule,
    RolesModule,
    StatsModule
  ],
  providers: [
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: ApiResponseInterceptor },
    { provide: APP_GUARD, useClass: ThrottlerGuard }
  ]
})
export class AppModule {}
