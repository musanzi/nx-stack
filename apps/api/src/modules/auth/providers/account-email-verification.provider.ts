import { Injectable } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthenticationRegistry, EmailVerificationHandler, EmailVerificationLink } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { User } from '@api/modules/users/entities';
import { IUserResponse } from '@api/modules/users/interfaces';
import { EmailVerificationRequestedEvent } from '../events';

@Injectable()
export class AccountEmailVerificationProvider extends EmailVerificationHandler {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly eventBus: EventBus,
    registry: AuthenticationRegistry
  ) {
    super();
    registry.registerHandler('emailVerification', this);
  }

  async send(link: EmailVerificationLink): Promise<void> {
    const user = await this.users.findOneOrFail({ where: { id: link.userId } });
    this.eventBus.publish(new EmailVerificationRequestedEvent({ name: user.name, email: link.email }, link.url));
  }

  async markVerified(userId: string, email: string): Promise<boolean> {
    const current = await this.users.update({ id: userId, email }, { emailVerified: true });
    if (current.affected) return true;

    const pending = await this.users
      .createQueryBuilder()
      .update(User)
      .set({ email: () => '"pendingEmail"', pendingEmail: null, emailVerified: true })
      .where('id = :userId AND "pendingEmail" = :email', { userId, email })
      .execute();

    return Boolean(pending.affected);
  }

  isVerified(user: IUserResponse): boolean {
    return user.emailVerified === true;
  }
}
