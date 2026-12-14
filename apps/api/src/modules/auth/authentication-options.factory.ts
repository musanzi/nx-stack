import { ConfigService } from '@nestjs/config';
import { AuthenticationModuleOptions, google } from '@nestjs/authentication';

export function createAuthenticationOptions(config: ConfigService): AuthenticationModuleOptions {
  const frontendUri = config.getOrThrow<string>('FRONTEND_URI');
  const sessionMaxAge = Number(config.get('SESSION_MAX_AGE'));

  return {
    session: {
      absoluteTtl: sessionMaxAge > 0 ? sessionMaxAge : '7d',
      idleTtl: '1d',
      trustedOrigins: [new URL(frontendUri).origin],
      metadata: (request) => ({ userAgent: request.headers['user-agent'], ip: request.ip })
    },
    passwordReset: {
      url: `${frontendUri}/auth/reset-password`,
      ttl: '1h'
    },
    emailVerification: {
      url: `${frontendUri}/auth/verify-email`,
      ttl: '24h'
    },
    oidc: {
      callbackUrl: config.getOrThrow<string>('GOOGLE_REDIRECT_URI'),
      redirectAfterLogin: frontendUri,
      providers: {
        google: google({
          clientId: config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
          clientSecret: config.getOrThrow<string>('GOOGLE_SECRET')
        })
      }
    }
  };
}
