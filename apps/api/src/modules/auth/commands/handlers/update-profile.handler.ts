import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IUserResponse } from '@api/modules/users/interfaces';
import { UpdateUser } from '@api/modules/users/commands';
import { UpdateProfile } from '../impl';

@CommandHandler(UpdateProfile)
export class UpdateProfileHandler implements ICommandHandler<UpdateProfile, IUserResponse> {
  constructor(private readonly commandBus: CommandBus) {}

  execute(command: UpdateProfile): Promise<IUserResponse> {
    const { currentUser, updateUserDto } = command;
    return this.commandBus.execute(
      new UpdateUser(currentUser.id, { name: updateUserDto.name, email: updateUserDto.email })
    );
  }
}
