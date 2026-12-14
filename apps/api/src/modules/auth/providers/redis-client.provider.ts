import { Logger, Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';

export const AUTHENTICATION_REDIS = Symbol('AUTHENTICATION_REDIS');

export function createAuthenticationRedisClient(url: string) {
  return createClient({ url });
}

export type AuthenticationRedisClient = ReturnType<typeof createAuthenticationRedisClient>;

export const authenticationRedisProvider: Provider = {
  provide: AUTHENTICATION_REDIS,
  inject: [ConfigService],
  useFactory: async (config: ConfigService): Promise<AuthenticationRedisClient> => {
    const logger = new Logger('AuthenticationRedis');
    const client = createAuthenticationRedisClient(config.getOrThrow<string>('REDIS_URL'));
    client.on('error', (error: Error) => logger.error(`Redis client error: ${error.message}`));
    await client.connect();
    return client;
  }
};
