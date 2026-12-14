import { BadRequestException } from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { SignInService } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { User } from '@api/modules/users/entities';
import { IUserResponse } from '@api/modules/users/interfaces';
import { UpdateUser } from '@api/modules/users/commands';
import { UpdatePassword } from '../impl';
import { PasswordVerifier } from '../../providers';

@CommandHandler(UpdatePassword)
export class UpdatePasswordHandler implements ICommandHandler<UpdatePassword, IUserResponse> {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly commandBus: CommandBus,
    private readonly passwordVerifier: PasswordVerifier,
    private readonly signInService: SignInService
  ) {}

  async execute(command: UpdatePassword): Promise<IUserResponse> {
    const { currentUser, updatePasswordDto } = command;
    const { currentPassword, password } = updatePasswordDto;

    const stored = await this.users
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.id = :id', { id: currentUser.id })
      .getOneOrFail();

    if (stored.password && !(await this.passwordVerifier.verify(currentPassword ?? '', stored.password))) {
      throw new BadRequestException('Le mot de passe actuel est incorrect');
    }

    const user = await this.commandBus.execute(new UpdateUser(currentUser.id, { password }));
    await this.signInService.signIn(currentUser.id, { method: 'password' });
    return user;
  }
}
