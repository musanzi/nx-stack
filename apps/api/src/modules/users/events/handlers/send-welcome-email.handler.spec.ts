import { Logger } from '@nestjs/common';
import { EmailVerificationService, PasswordResetService } from '@nestjs/authentication';
import { InMemoryMailTransport } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestMailModule } from '@api/shared/testing/mail';
import { WelcomeMail } from '../../mails';
import { WelcomeUserEvent } from '../impl';
import { SendWelcomeEmailHandler } from './send-welcome-email.handler';

describe('SendWelcomeEmailHandler', () => {
  const mailbox = new InMemoryMailTransport();
  const request = vi.fn();
  const send = vi.fn();
  const user = { id: 'user-1', name: '<Alice>', email: 'alice@example.com', emailVerified: false };
  const verifiedUser = { ...user, emailVerified: true };
  let handler: SendWelcomeEmailHandler;

  beforeEach(async () => {
    mailbox.clear();
    request.mockReset();
    send.mockReset().mockResolvedValue({ expiresAt: new Date() });
    const module = await Test.createTestingModule({
      imports: [createTestMailModule(mailbox)],
      providers: [
        SendWelcomeEmailHandler,
        WelcomeMail,
        { provide: PasswordResetService, useValue: { request } },
        { provide: EmailVerificationService, useValue: { send } }
      ]
    }).compile();
    handler = module.get(SendWelcomeEmailHandler);
  });

  it('sends a welcome email with escaped HTML and requests a password setup link', async () => {
    await handler.handle(new WelcomeUserEvent(user, true));
    const mail = mailbox.assertSent({ to: user.email });
    expect(mail.subject).toBe('Bienvenue sur nx-stack');
    expect(mail.html).toContain('&lt;Alice&gt;');
    expect(mail.text).toContain('définir votre mot de passe');
    expect(request).toHaveBeenCalledWith(user.email);
    expect(send).not.toHaveBeenCalled();
  });

  it('sends a verification link when the user chose a password', async () => {
    await handler.handle(new WelcomeUserEvent(user));
    expect(mailbox.assertSent().text).toContain('vérifier votre adresse e-mail');
    expect(send).toHaveBeenCalledWith({ id: user.id, email: user.email });
    expect(request).not.toHaveBeenCalled();
  });

  it('sends no link for an address already verified', async () => {
    await handler.handle(new WelcomeUserEvent(verifiedUser));
    expect(mailbox.assertSent().text).not.toContain('second email');
    expect(send).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });

  it('still sends the verification link and logs the cause when the welcome email fails', async () => {
    mailbox.failNext(new Error('SMTP details'));
    await expect(handler.handle(new WelcomeUserEvent(user))).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledWith({ id: user.id, email: user.email });
    expect(Logger.prototype.error).toHaveBeenCalledWith(expect.stringContaining('SMTP details'));
  });
});
