import { Injectable } from '@nestjs/common';
import { Mailable, MailContent } from '@nestjs/mail';
import { buildEmailHtml } from '@api/shared/helpers';
import { EmailVerificationRequestedEvent } from '../events/impl';

@Injectable()
export class VerifyEmailMail implements Mailable<EmailVerificationRequestedEvent> {
  render({ user, link }: EmailVerificationRequestedEvent): MailContent {
    return {
      subject: 'Vérifiez votre adresse e-mail',
      html: buildEmailHtml({
        title: 'Vérifiez votre adresse e-mail',
        greetingName: user.name,
        intro: 'Confirmez que cette adresse vous appartient pour pouvoir l’utiliser sur nx-stack.',
        action: { label: 'Vérifier mon adresse e-mail', url: link },
        note: "Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet email."
      })
    };
  }
}
