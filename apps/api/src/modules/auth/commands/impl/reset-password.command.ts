import { Command } from '@nestjs/cqrs';
import { ResetPasswordDto } from '../../dto';

export class ResetPassword extends Command<void> {
  constructor(public readonly resetPasswordDto: ResetPasswordDto) {
    super();
  }
}
