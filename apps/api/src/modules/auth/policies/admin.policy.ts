import { Policy } from '@nestjs/authorization';
import { IUserResponse } from '@api/modules/users/interfaces';
import { Roles } from '../enums';

@Policy()
export class AdminPolicy {
  administer(user: IUserResponse | null): boolean {
    return user?.roles.includes(Roles.ADMIN) ?? false;
  }
}
