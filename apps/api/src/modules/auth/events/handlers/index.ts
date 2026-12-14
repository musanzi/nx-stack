import { Provider } from '@nestjs/common';
import { SendEmailVerificationHandler } from './send-email-verification.handler';
import { SendResetPasswordEmailHandler } from './send-reset-password-email.handler';

export const EventHandlers: Provider[] = [SendResetPasswordEmailHandler, SendEmailVerificationHandler];
