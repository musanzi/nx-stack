import { Injectable } from '@nestjs/common';
import { Mailable, MailContent } from '@nestjs/mail';
import { buildEmailHtml } from '@api/shared/helpers';
import { ResetPasswordRequestedEvent } from '../events/impl';

@Injectable()
export class ResetPasswordMail implements Mailable<ResetPasswordRequestedEvent> {
  render({ user, link }: ResetPasswordRequestedEvent): MailContent {
    return {
      subject: 'Réinitialisation du mot de passe',
      html: buildEmailHtml({
        title: 'Réinitialisation du mot de passe',
        greetingName: user.name,
        intro: 'Nous avons reçu une demande de réinitialisation de votre mot de passe.',
        action: { label: 'Réinitialiser mon mot de passe', url: link },
        note: "Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet email."
      })
    };
  }
}
