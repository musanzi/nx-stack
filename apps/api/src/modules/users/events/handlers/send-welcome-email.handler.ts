import { Logger } from '@nestjs/common';
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { EmailVerificationService, PasswordResetService } from '@nestjs/authentication';
import { Mailer } from '@nestjs/mail';
import { WelcomeMail } from '../../mails';
import { WelcomeUserEvent } from '../impl';

@EventsHandler(WelcomeUserEvent)
export class SendWelcomeEmailHandler implements IEventHandler<WelcomeUserEvent> {
  private readonly logger = new Logger(SendWelcomeEmailHandler.name);

  constructor(
    private readonly mailer: Mailer,
    private readonly passwordResetService: PasswordResetService,
    private readonly emailVerificationService: EmailVerificationService
  ) {}

  async handle(event: WelcomeUserEvent): Promise<void> {
    if (event.passwordSetupRequired) {
      this.passwordResetService.request(event.user.email);
    } else if (!event.user.emailVerified) {
      await this.emailVerificationService.send({ id: event.user.id, email: event.user.email });
    }

    try {
      await this.mailer.send(WelcomeMail, { to: event.user.email, data: event });
    } catch (error) {
      this.logger.error(`Welcome email delivery failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
