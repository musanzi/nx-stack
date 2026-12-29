import { Logger } from '@nestjs/common';
import { InMemoryMailTransport } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { createTestMailModule } from '@api/shared/testing/mail';
import { ResetPasswordMail } from '../../mails';
import { ResetPasswordRequestedEvent } from '../impl';
import { SendResetPasswordEmailHandler } from './send-reset-password-email.handler';

describe('SendResetPasswordEmailHandler', () => {
  const mailbox = new InMemoryMailTransport();
  const event = new ResetPasswordRequestedEvent(
    { name: 'Alice', email: 'alice@example.com' },
    'https://web.example/reset?token=test-token&source=email'
  );
  let handler: SendResetPasswordEmailHandler;

  beforeEach(async () => {
    mailbox.clear();
    const module = await Test.createTestingModule({
      imports: [createTestMailModule(mailbox)],
      providers: [SendResetPasswordEmailHandler, ResetPasswordMail]
    }).compile();
    handler = module.get(SendResetPasswordEmailHandler);
  });

  it('sends the reset action and a readable fallback link to the account email', async () => {
    await handler.handle(event);
    const mail = mailbox.assertSent({ to: event.user.email });
    expect(mail.subject).toBe('Réinitialisation du mot de passe');
    expect(mail.link('/reset').href).toBe(event.link);
    expect(mail.text).toContain(event.link);
  });

  it('logs the cause of a delivery failure without throwing', async () => {
    mailbox.failNext(new Error('SMTP details'));
    await expect(handler.handle(event)).resolves.toBeUndefined();
    mailbox.assertNotSent();
    expect(Logger.prototype.error).toHaveBeenCalledWith(expect.stringContaining('SMTP details'));
  });
});
