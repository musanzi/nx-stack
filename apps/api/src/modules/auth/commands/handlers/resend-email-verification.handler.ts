import { Logger } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { EmailVerificationService } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { User } from '@api/modules/users/entities';
import { ResendEmailVerification } from '../impl';

@CommandHandler(ResendEmailVerification)
export class ResendEmailVerificationHandler implements ICommandHandler<ResendEmailVerification, void> {
  private readonly logger = new Logger(ResendEmailVerificationHandler.name);

  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly emailVerificationService: EmailVerificationService
  ) {}

  async execute(command: ResendEmailVerification): Promise<void> {
    void this.sendToUnverifiedAccount(command.resendEmailVerificationDto.email).catch((error: unknown) =>
      this.logger.error(`Resend email verification failed: ${error instanceof Error ? error.message : String(error)}`)
    );
  }

  private async sendToUnverifiedAccount(email: string): Promise<void> {
    const user = await this.users
      .createQueryBuilder('user')
      .where('LOWER(user.email) = :email', { email: email.trim().toLowerCase() })
      .getOne();

    if (user && !user.emailVerified) await this.emailVerificationService.send({ id: user.id, email: user.email });
  }
}
