import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthenticationRegistry, SessionCookieProvider, SessionRecord } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { User } from '@api/modules/users/entities';
import { IUserResponse } from '@api/modules/users/interfaces';
import { mapUserRoles } from '@api/modules/users/helpers';

@Injectable()
export class SessionAuthProvider extends SessionCookieProvider<IUserResponse> {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    registry: AuthenticationRegistry
  ) {
    super();
    registry.registerProvider(this);
  }

  protected async validate(session: SessionRecord): Promise<IUserResponse | null> {
    const user = await this.users.findOne({ where: { id: session.userId }, relations: { roles: true } });
    return user ? mapUserRoles(user) : null;
  }
}
