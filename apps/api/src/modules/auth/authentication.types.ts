import { IUserResponse } from '@api/modules/users/interfaces';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: IUserResponse;
  }
}
