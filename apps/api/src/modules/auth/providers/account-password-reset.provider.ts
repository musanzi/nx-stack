import { Injectable } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import {
  AuthenticationRegistry,
  PasswordResetAccount,
  PasswordResetHandler,
  PasswordResetLink
} from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { User } from '@api/modules/users/entities';
import { ResetPasswordRequestedEvent } from '../events';

@Injectable()
export class AccountPasswordResetProvider extends PasswordResetHandler {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly eventBus: EventBus,
    registry: AuthenticationRegistry
  ) {
    super();
    registry.registerHandler('passwordReset', this);
  }

  async findUser(email: string): Promise<PasswordResetAccount | null> {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('LOWER(user.email) = :email', { email })
      .getOne();

    return user ? { id: user.id, email: user.email, passwordHash: user.password ?? null } : null;
  }

  async send(link: PasswordResetLink): Promise<void> {
    const user = await this.users.findOneOrFail({ where: { id: link.userId } });
    this.eventBus.publish(new ResetPasswordRequestedEvent({ name: user.name, email: link.email }, link.url));
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await this.users.update({ id: userId }, { password: passwordHash });
  }
}
