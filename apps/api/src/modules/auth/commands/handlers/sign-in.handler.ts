import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { CommandHandler, ICommandHandler, QueryBus } from '@nestjs/cqrs';
import { SignInService } from '@nestjs/authentication';
import { IUserResponse } from '@api/modules/users/interfaces';
import { ValidateCredentials } from '../../queries';
import { SignIn } from '../impl';

@CommandHandler(SignIn)
export class SignInHandler implements ICommandHandler<SignIn, IUserResponse> {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly signInService: SignInService
  ) {}

  async execute(command: SignIn): Promise<IUserResponse> {
    const { email, password } = command.signInDto;
    const user = await this.queryBus.execute(new ValidateCredentials(email, password));

    if (!user) throw new UnauthorizedException('Les identifiants saisis sont invalides');
    if (!user.emailVerified) {
      throw new ForbiddenException('Vérifiez votre adresse e-mail avant de vous connecter');
    }

    await this.signInService.signIn(user.id, { method: 'password' });
    return user;
  }
}
