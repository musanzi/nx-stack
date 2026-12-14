import { Provider } from '@nestjs/common';
import { ForgotPasswordHandler } from './forgot-password.handler';
import { ResendEmailVerificationHandler } from './resend-email-verification.handler';
import { ResendPendingEmailVerificationHandler } from './resend-pending-email-verification.handler';
import { ResetPasswordHandler } from './reset-password.handler';
import { SignInHandler } from './sign-in.handler';
import { SignOutHandler } from './sign-out.handler';
import { SignUpHandler } from './sign-up.handler';
import { UpdatePasswordHandler } from './update-password.handler';
import { UpdateProfileHandler } from './update-profile.handler';
import { VerifyEmailHandler } from './verify-email.handler';

export const CommandHandlers: Provider[] = [
  SignInHandler,
  SignUpHandler,
  SignOutHandler,
  UpdateProfileHandler,
  UpdatePasswordHandler,
  ForgotPasswordHandler,
  ResetPasswordHandler,
  VerifyEmailHandler,
  ResendEmailVerificationHandler,
  ResendPendingEmailVerificationHandler
];
