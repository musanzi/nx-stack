import { BadRequestException } from '@nestjs/common';
import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { MailerService } from '@nestjs-modules/mailer';
import { EmailVerificationService, PasswordResetService } from '@nestjs/authentication';
import { buildEmailBody } from '@api/shared/helpers';
import { WelcomeUserEvent } from '../impl';

@EventsHandler(WelcomeUserEvent)
export class SendWelcomeEmailHandler implements IEventHandler<WelcomeUserEvent> {
  constructor(
    private readonly mailerService: MailerService,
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
      const content = buildEmailBody({
        title: 'Bienvenue sur nx-stack',
        greetingName: event.user.name,
        intro: 'Votre compte nx-stack a bien été créé.',
        note: this.nextStepNote(event)
      });

      await this.mailerService.sendMail({
        to: event.user.email,
        subject: 'Bienvenue sur nx-stack',
        ...content
      });
    } catch {
      throw new BadRequestException("Envoi d'email impossible");
    }
  }

  private nextStepNote(event: WelcomeUserEvent): string | undefined {
    if (event.passwordSetupRequired) {
      return 'Vous allez recevoir un second email contenant un lien pour définir votre mot de passe.';
    }
    if (!event.user.emailVerified) {
      return 'Vous allez recevoir un second email contenant un lien pour vérifier votre adresse e-mail.';
    }
    return undefined;
  }
}
