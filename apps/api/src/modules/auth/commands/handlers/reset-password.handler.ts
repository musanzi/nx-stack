import { BadRequestException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PasswordResetService } from '@nestjs/authentication';
import { ResetPassword } from '../impl';

@CommandHandler(ResetPassword)
export class ResetPasswordHandler implements ICommandHandler<ResetPassword, void> {
  constructor(private readonly passwordResetService: PasswordResetService) {}

  async execute(command: ResetPassword): Promise<void> {
    const { token, password } = command.resetPasswordDto;
    const result = await this.passwordResetService.reset(token, password);

    if (!result) throw new BadRequestException('Lien de réinitialisation invalide ou expiré');
  }
}
