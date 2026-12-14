import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { createAuthenticationOptions } from './authentication-options.factory';

describe('createAuthenticationOptions', () => {
  const config = (values: Record<string, string> = {}) =>
    new ConfigService({
      FRONTEND_URI: 'https://app.example.com/portal',
      GOOGLE_CLIENT_ID: 'client-id',
      GOOGLE_SECRET: 'client-secret',
      GOOGLE_REDIRECT_URI: 'https://api.example.com/auth/google/redirect',
      ...values
    });

  it('trusts only the web application origin for cookie sign in', () => {
    expect(createAuthenticationOptions(config()).session.trustedOrigins).toEqual(['https://app.example.com']);
  });

  it('sends reset links and Google sign ins back to the web application', () => {
    const options = createAuthenticationOptions(config());
    expect(options.passwordReset.url).toBe('https://app.example.com/portal/auth/reset-password');
    expect(options.oidc.redirectAfterLogin).toBe('https://app.example.com/portal');
    expect(options.oidc.callbackUrl).toBe('https://api.example.com/auth/google/redirect');
  });

  it.each([
    [{}, '7d'],
    [{ SESSION_MAX_AGE: 'invalid' }, '7d'],
    [{ SESSION_MAX_AGE: '3600000' }, 3600000]
  ])('uses the configured session lifetime: %j', (values, expected) => {
    expect(createAuthenticationOptions(config(values)).session.absoluteTtl).toBe(expected);
  });

  it('refuses to start without the Google client configuration', () => {
    vi.stubEnv('GOOGLE_SECRET', undefined);
    expect(() => createAuthenticationOptions(config({ GOOGLE_SECRET: undefined }))).toThrow();
  });
});
