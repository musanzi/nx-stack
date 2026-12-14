import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { SignInService } from '@nestjs/authentication';
import { SignOut } from '../impl';

@CommandHandler(SignOut)
export class SignOutHandler implements ICommandHandler<SignOut, void> {
  constructor(private readonly signInService: SignInService) {}

  async execute(): Promise<void> {
    await this.signInService.signOut();
  }
}
