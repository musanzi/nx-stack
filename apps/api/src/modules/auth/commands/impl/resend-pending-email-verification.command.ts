import { Command } from '@nestjs/cqrs';
import { IUserResponse } from '@api/modules/users/interfaces';

export class ResendPendingEmailVerification extends Command<void> {
  constructor(public readonly currentUser: IUserResponse) {
    super();
  }
}
