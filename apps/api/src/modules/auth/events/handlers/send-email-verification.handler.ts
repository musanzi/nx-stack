import { Logger } from '@nestjs/common';
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { MailerService } from '@nestjs-modules/mailer';
import { buildEmailBody } from '@api/shared/helpers';
import { EmailVerificationRequestedEvent } from '../impl';

@EventsHandler(EmailVerificationRequestedEvent)
export class SendEmailVerificationHandler implements IEventHandler<EmailVerificationRequestedEvent> {
  private readonly logger = new Logger(SendEmailVerificationHandler.name);

  constructor(private readonly mailerService: MailerService) {}

  async handle(event: EmailVerificationRequestedEvent): Promise<void> {
    const content = buildEmailBody({
      title: 'Vérifiez votre adresse e-mail',
      greetingName: event.user.name,
      intro: 'Confirmez que cette adresse vous appartient pour pouvoir l’utiliser sur nx-stack.',
      action: {
        label: 'Vérifier mon adresse e-mail',
        url: event.link
      },
      note: "Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet email."
    });

    try {
      await this.mailerService.sendMail({
        to: event.user.email,
        subject: 'Vérifiez votre adresse e-mail',
        ...content
      });
    } catch (error) {
      this.logger.error(
        `Email verification delivery failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
