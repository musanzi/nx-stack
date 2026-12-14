import { BadRequestException, HttpException, Logger } from '@nestjs/common';
import { CommandHandler, ICommandHandler, QueryBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { EmailVerificationService, PasswordHasher, SessionService } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { mapRoleIds } from '../../helpers';
import { User } from '../../entities';
import { IUserResponse } from '../../interfaces';
import { FindUserById } from '../../queries';
import { UpdateUser } from '../impl';

@CommandHandler(UpdateUser)
export class UpdateUserHandler implements ICommandHandler<UpdateUser, IUserResponse> {
  private readonly logger = new Logger(UpdateUserHandler.name);

  constructor(
    @InjectRepository(User)
    private readonly repository: Repository<User>,
    private readonly queryBus: QueryBus,
    private readonly passwordHasher: PasswordHasher,
    private readonly sessions: SessionService,
    private readonly emailVerificationService: EmailVerificationService
  ) {}

  async execute(command: UpdateUser): Promise<IUserResponse> {
    const { email, name, password, avatar, roles } = command.updateUserDto;

    try {
      if (!command.id) throw new BadRequestException('Utilisateur introuvable');

      const user = await this.repository.findOneOrFail({ where: { id: command.id } });
      const requestedEmail = email?.trim();
      const changesEmail = Boolean(requestedEmail) && requestedEmail.toLowerCase() !== user.email.toLowerCase();

      if (changesEmail && (await this.isEmailTaken(requestedEmail))) {
        throw new BadRequestException('Cette adresse e-mail est déjà utilisée');
      }

      const newUser = this.repository.merge(user, {
        pendingEmail: changesEmail ? requestedEmail : requestedEmail ? null : undefined,
        name,
        password: password ? await this.passwordHasher.hash(password) : undefined,
        avatar,
        roles: roles ? mapRoleIds(roles) : undefined
      });

      const updatedUser = await this.repository.save(newUser);

      if (password) await this.sessions.revokeAll(updatedUser.id);
      if (changesEmail) await this.emailVerificationService.send({ id: updatedUser.id, email: requestedEmail });

      return await this.queryBus.execute(new FindUserById(updatedUser.id));
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(
        `Update user failed id="${command.id}": ${error instanceof Error ? error.message : String(error)}`
      );
      throw new BadRequestException('Mise à jour impossible');
    }
  }

  private isEmailTaken(email: string): Promise<boolean> {
    return this.repository
      .createQueryBuilder('user')
      .withDeleted()
      .where('LOWER(user.email) = :email', { email: email.toLowerCase() })
      .getExists();
  }
}
