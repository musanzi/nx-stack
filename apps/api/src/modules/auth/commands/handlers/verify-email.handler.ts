import { BadRequestException, Logger } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { EmailVerificationService } from '@nestjs/authentication';
import { VerifyEmail } from '../impl';

@CommandHandler(VerifyEmail)
export class VerifyEmailHandler implements ICommandHandler<VerifyEmail, void> {
  private readonly logger = new Logger(VerifyEmailHandler.name);

  constructor(private readonly emailVerificationService: EmailVerificationService) {}

  async execute(command: VerifyEmail): Promise<void> {
    const invalid = new BadRequestException('Lien de vérification invalide ou expiré');
    let verified: { userId: string; email: string } | null;

    try {
      verified = await this.emailVerificationService.verify(command.verifyEmailDto.token);
    } catch (error) {
      this.logger.error(`Email verification failed: ${error instanceof Error ? error.message : String(error)}`);
      throw invalid;
    }

    if (!verified) throw invalid;
  }
}
