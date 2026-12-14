import { MailerService } from '@nestjs-modules/mailer';
import { EmailVerificationService, PasswordResetService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WelcomeUserEvent } from '../impl';
import { SendWelcomeEmailHandler } from './send-welcome-email.handler';

describe('SendWelcomeEmailHandler', () => {
  const sendMail = vi.fn<MailerService['sendMail']>();
  const request = vi.fn();
  const send = vi.fn();
  const user = { id: 'user-1', name: '<Alice>', email: 'alice@example.com', emailVerified: false };
  const verifiedUser = { ...user, emailVerified: true };
  let handler: SendWelcomeEmailHandler;

  beforeEach(async () => {
    sendMail.mockReset().mockResolvedValue(undefined);
    request.mockReset();
    send.mockReset().mockResolvedValue({ expiresAt: new Date() });
    const module = await Test.createTestingModule({
      providers: [
        SendWelcomeEmailHandler,
        { provide: MailerService, useValue: { sendMail } },
        { provide: PasswordResetService, useValue: { request } },
        { provide: EmailVerificationService, useValue: { send } }
      ]
    }).compile();
    handler = module.get(SendWelcomeEmailHandler);
  });

  it('sends a welcome email with escaped HTML and requests a password setup link', async () => {
    await handler.handle(new WelcomeUserEvent(user, true));
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: user.email,
        subject: 'Bienvenue sur nx-stack',
        html: expect.stringContaining('&lt;Alice&gt;'),
        text: expect.stringContaining('définir votre mot de passe')
      })
    );
    expect(request).toHaveBeenCalledWith(user.email);
    expect(send).not.toHaveBeenCalled();
  });

  it('sends a verification link when the user chose a password', async () => {
    await handler.handle(new WelcomeUserEvent(user));
    expect(sendMail.mock.calls[0][0].text).toContain('vérifier votre adresse e-mail');
    expect(send).toHaveBeenCalledWith({ id: user.id, email: user.email });
    expect(request).not.toHaveBeenCalled();
  });

  it('sends no link for an address already verified', async () => {
    await handler.handle(new WelcomeUserEvent(verifiedUser));
    expect(sendMail.mock.calls[0][0].text).not.toContain('second email');
    expect(send).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });

  it('still sends the verification link when the welcome email fails', async () => {
    sendMail.mockRejectedValue(new Error('SMTP details'));
    await expect(handler.handle(new WelcomeUserEvent(user))).rejects.toThrow("Envoi d'email impossible");
    expect(send).toHaveBeenCalledWith({ id: user.id, email: user.email });
  });
});
