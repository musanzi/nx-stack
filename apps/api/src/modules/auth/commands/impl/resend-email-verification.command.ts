import { Command } from '@nestjs/cqrs';
import { ResendEmailVerificationDto } from '../../dto';

export class ResendEmailVerification extends Command<void> {
  constructor(public readonly resendEmailVerificationDto: ResendEmailVerificationDto) {
    super();
  }
}
