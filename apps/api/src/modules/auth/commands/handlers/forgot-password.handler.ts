import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PasswordResetService } from '@nestjs/authentication';
import { ForgotPassword } from '../impl';

@CommandHandler(ForgotPassword)
export class ForgotPasswordHandler implements ICommandHandler<ForgotPassword, void> {
  constructor(private readonly passwordResetService: PasswordResetService) {}

  async execute(command: ForgotPassword): Promise<void> {
    this.passwordResetService.request(command.forgotPasswordDto.email);
  }
}
