import { Command } from '@nestjs/cqrs';
import { VerifyEmailDto } from '../../dto';

export class VerifyEmail extends Command<void> {
  constructor(public readonly verifyEmailDto: VerifyEmailDto) {
    super();
  }
}
