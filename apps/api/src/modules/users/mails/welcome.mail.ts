import { Injectable } from '@nestjs/common';
import { Mailable, MailContent } from '@nestjs/mail';
import { buildEmailHtml } from '@api/shared/helpers';
import { WelcomeUserEvent } from '../events/impl';

@Injectable()
export class WelcomeMail implements Mailable<WelcomeUserEvent> {
  render(event: WelcomeUserEvent): MailContent {
    return {
      subject: 'Bienvenue sur nx-stack',
      html: buildEmailHtml({
        title: 'Bienvenue sur nx-stack',
        greetingName: event.user.name,
        intro: 'Votre compte nx-stack a bien été créé.',
        note: this.nextStepNote(event)
      })
    };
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
