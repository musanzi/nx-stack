import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { PasswordHasher } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { User } from '@api/modules/users/entities';
import { IUserResponse } from '@api/modules/users/interfaces';
import { mapUserRoles } from '@api/modules/users/helpers';
import { ValidateCredentials } from '../impl';
import { PasswordVerifier } from '../../providers';

@QueryHandler(ValidateCredentials)
export class ValidateCredentialsHandler implements IQueryHandler<ValidateCredentials, IUserResponse | null> {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly passwordVerifier: PasswordVerifier,
    private readonly passwordHasher: PasswordHasher
  ) {}

  async execute(query: ValidateCredentials): Promise<IUserResponse | null> {
    const found = await this.users
      .createQueryBuilder('user')
      .addSelect('user.password')
      .leftJoinAndSelect('user.roles', 'roles')
      .where('user.email = :email', { email: query.email })
      .getOne();

    const valid = await this.passwordVerifier.verify(query.password, found?.password);
    if (!valid || !found) return null;

    if (this.passwordVerifier.needsRehash(found.password)) {
      await this.users.update({ id: found.id }, { password: await this.passwordHasher.hash(query.password) });
    }

    delete found.password;
    return mapUserRoles(found);
  }
}
