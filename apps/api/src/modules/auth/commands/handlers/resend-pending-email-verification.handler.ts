import { BadRequestException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { EmailVerificationService } from '@nestjs/authentication';
import { ResendPendingEmailVerification } from '../impl';

@CommandHandler(ResendPendingEmailVerification)
export class ResendPendingEmailVerificationHandler implements ICommandHandler<ResendPendingEmailVerification, void> {
  constructor(private readonly emailVerificationService: EmailVerificationService) {}

  async execute(command: ResendPendingEmailVerification): Promise<void> {
    const { id, pendingEmail } = command.currentUser;
    if (!pendingEmail) throw new BadRequestException('Aucune adresse e-mail en attente de vérification');

    await this.emailVerificationService.send({ id, email: pendingEmail });
  }
}
