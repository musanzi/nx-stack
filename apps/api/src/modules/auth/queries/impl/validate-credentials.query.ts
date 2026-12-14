import { Query } from '@nestjs/cqrs';
import { IUserResponse } from '@api/modules/users/interfaces';

export class ValidateCredentials extends Query<IUserResponse | null> {
  constructor(
    public readonly email: string,
    public readonly password: string
  ) {
    super();
  }
}
