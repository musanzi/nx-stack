import { BadRequestException, Logger } from '@nestjs/common';
import { CommandHandler, EventBus, ICommandHandler, QueryBus } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { PasswordHasher } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { mapRoleIds } from '../../helpers';
import { User } from '../../entities';
import { IUserResponse } from '../../interfaces';
import { FindUserById } from '../../queries';
import { CreateUser } from '../impl';
import { WelcomeUserEvent } from '../../events';
import { FindRoleByName } from '@api/modules/roles/queries';

@CommandHandler(CreateUser)
export class CreateUserHandler implements ICommandHandler<CreateUser, IUserResponse> {
  private readonly logger = new Logger(CreateUserHandler.name);

  constructor(
    @InjectRepository(User)
    private readonly repository: Repository<User>,
    private readonly eventBus: EventBus,
    private readonly queryBus: QueryBus,
    private readonly passwordHasher: PasswordHasher
  ) {}

  async execute(command: CreateUser): Promise<IUserResponse> {
    const { email, name, password, avatar, roles } = command.createUserDto;

    try {
      const userRoles = roles ? mapRoleIds(roles) : [await this.queryBus.execute(new FindRoleByName('user'))];
      const user = this.repository.create({
        email,
        name,
        password: password ? await this.passwordHasher.hash(password) : null,
        emailVerified: false,
        avatar,
        roles: userRoles
      });

      const createdUser = await this.repository.save(user);

      this.eventBus.publish(new WelcomeUserEvent(createdUser, !password));

      return await this.queryBus.execute(new FindUserById(createdUser.id));
    } catch (error) {
      this.logger.error(
        `Create user failed email="${email}": ${error instanceof Error ? error.message : String(error)}`
      );
      throw new BadRequestException("Création de l'utilisateur impossible");
    }
  }
}
