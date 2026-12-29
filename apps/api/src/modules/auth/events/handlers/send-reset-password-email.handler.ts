import { Logger } from '@nestjs/common';
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { Mailer } from '@nestjs/mail';
import { ResetPasswordMail } from '../../mails';
import { ResetPasswordRequestedEvent } from '../impl';

@EventsHandler(ResetPasswordRequestedEvent)
export class SendResetPasswordEmailHandler implements IEventHandler<ResetPasswordRequestedEvent> {
  private readonly logger = new Logger(SendResetPasswordEmailHandler.name);

  constructor(private readonly mailer: Mailer) {}

  async handle(event: ResetPasswordRequestedEvent): Promise<void> {
    try {
      await this.mailer.send(ResetPasswordMail, { to: event.user.email, data: event });
    } catch (error) {
      this.logger.error(
        `Reset password email delivery failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
