import { Logger } from '@nestjs/common';
import { InMemoryMailTransport } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestMailModule } from '@api/shared/testing/mail';
import { VerifyEmailMail } from '../../mails';
import { EmailVerificationRequestedEvent } from '../impl';
import { SendEmailVerificationHandler } from './send-email-verification.handler';

describe('SendEmailVerificationHandler', () => {
  const mailbox = new InMemoryMailTransport();
  const event = new EmailVerificationRequestedEvent(
    { name: 'Alice', email: 'alice@example.com' },
    'https://web.example/verify?token=test-token'
  );
  let handler: SendEmailVerificationHandler;

  beforeEach(async () => {
    mailbox.clear();
    const module = await Test.createTestingModule({
      imports: [createTestMailModule(mailbox)],
      providers: [SendEmailVerificationHandler, VerifyEmailMail]
    }).compile();
    handler = module.get(SendEmailVerificationHandler);
  });

  it('sends the verification link to the address being verified', async () => {
    await handler.handle(event);
    const mail = mailbox.assertSent({ to: event.user.email });
    expect(mail.subject).toBe('Vérifiez votre adresse e-mail');
    expect(mail.link('/verify').href).toBe(event.link);
  });

  it('logs the cause of a delivery failure without throwing', async () => {
    mailbox.failNext(new Error('SMTP details'));
    await expect(handler.handle(event)).resolves.toBeUndefined();
    expect(Logger.prototype.error).toHaveBeenCalledWith(expect.stringContaining('SMTP details'));
  });
});
