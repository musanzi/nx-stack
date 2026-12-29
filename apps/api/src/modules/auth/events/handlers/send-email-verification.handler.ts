import { Logger } from '@nestjs/common';
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { Mailer } from '@nestjs/mail';
import { VerifyEmailMail } from '../../mails';
import { EmailVerificationRequestedEvent } from '../impl';

@EventsHandler(EmailVerificationRequestedEvent)
export class SendEmailVerificationHandler implements IEventHandler<EmailVerificationRequestedEvent> {
  private readonly logger = new Logger(SendEmailVerificationHandler.name);

  constructor(private readonly mailer: Mailer) {}

  async handle(event: EmailVerificationRequestedEvent): Promise<void> {
    try {
      await this.mailer.send(VerifyEmailMail, { to: event.user.email, data: event });
    } catch (error) {
      this.logger.error(
        `Email verification delivery failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
