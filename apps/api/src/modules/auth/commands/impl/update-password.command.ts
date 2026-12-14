import { Command } from '@nestjs/cqrs';
import { IUserResponse } from '@api/modules/users/interfaces';
import { UpdatePasswordDto } from '../../dto';

export class UpdatePassword extends Command<IUserResponse> {
  constructor(
    public readonly currentUser: IUserResponse,
    public readonly updatePasswordDto: UpdatePasswordDto
  ) {
    super();
  }
}
