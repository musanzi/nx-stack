import { Command } from '@nestjs/cqrs';
import { IUserResponse } from '@api/modules/users/interfaces';
import { SignInDto } from '../../dto';

export class SignIn extends Command<IUserResponse> {
  constructor(public readonly signInDto: SignInDto) {
    super();
  }
}
