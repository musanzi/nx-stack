import { Provider } from '@nestjs/common';
import { ResetPasswordMail } from './reset-password.mail';
import { VerifyEmailMail } from './verify-email.mail';

export * from './reset-password.mail';
export * from './verify-email.mail';

export const Mails: Provider[] = [ResetPasswordMail, VerifyEmailMail];
