import { ConfigService } from '@nestjs/config';
import { MailModuleOptions, SmtpTransport, SmtpTransportOptions } from '@nestjs/mail';

export function createMailOptions(config: ConfigService): MailModuleOptions {
  const user = config.get<string>('MAIL_USERNAME');

  return {
    transport: new SmtpTransport({
      host: config.getOrThrow<string>('MAIL_HOST'),
      port: Number(config.get('MAIL_PORT')) || undefined,
      startTls: config.get<SmtpTransportOptions['startTls']>('MAIL_STARTTLS') || undefined,
      auth: user ? { user, pass: config.get<string>('MAIL_PASSWORD') } : undefined
    }),
    from: config.get<string>('MAIL_FROM') || `nx-stack Support <${user || 'support@nx-stack.local'}>`
  };
}
