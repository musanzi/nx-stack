import { Injectable } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { InjectDataSource } from '@nestjs/typeorm';
import { AuthenticationRegistry, OidcAccountResolver, OidcProfile, OidcResolveContext } from '@nestjs/authentication';
import { DataSource, EntityManager } from 'typeorm';
import { User, UserIdentity } from '@api/modules/users/entities';
import { WelcomeUserEvent } from '@api/modules/users/events';
import { Role } from '@api/modules/roles/entities';
import { Roles } from '../enums';

@Injectable()
export class GoogleAccountResolver extends OidcAccountResolver {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly eventBus: EventBus,
    registry: AuthenticationRegistry
  ) {
    super();
    registry.registerHandler('oidc', this);
  }

  async resolveUser(
    profile: OidcProfile,
    _tokens: unknown,
    { linkTo }: OidcResolveContext
  ): Promise<{ id: string } | null> {
    const identities = this.dataSource.getRepository(UserIdentity);
    const identity = await identities.findOne({ where: { provider: profile.provider, subject: profile.subject } });

    if (linkTo) {
      if (identity) return identity.userId === linkTo.id ? { id: linkTo.id } : null;
      await identities.insert({ provider: profile.provider, subject: profile.subject, userId: linkTo.id });
      return { id: linkTo.id };
    }

    if (identity) {
      const owner = await this.dataSource.getRepository(User).findOne({ where: { id: identity.userId } });
      return owner ? { id: owner.id } : null;
    }

    if (!profile.email || !profile.emailVerified) return null;

    const account = await this.dataSource.transaction((manager) => this.linkOrCreateAccount(manager, profile));
    if (account?.created) this.eventBus.publish(new WelcomeUserEvent(account.user));

    return account ? { id: account.user.id } : null;
  }

  private async linkOrCreateAccount(
    manager: EntityManager,
    profile: OidcProfile
  ): Promise<{ user: User; created: boolean } | null> {
    const existing = await manager
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('LOWER(user.email) = :email', { email: profile.email.toLowerCase() })
      .getOne();

    if (existing?.password) return null;

    if (existing && !existing.emailVerified) {
      await manager.getRepository(User).update({ id: existing.id }, { emailVerified: true });
    }

    const user = existing ?? (await this.createAccount(manager, profile));
    await manager
      .getRepository(UserIdentity)
      .insert({ provider: profile.provider, subject: profile.subject, userId: user.id });

    return { user, created: !existing };
  }

  private async createAccount(manager: EntityManager, profile: OidcProfile): Promise<User> {
    const role = await manager.getRepository(Role).findOneOrFail({ where: { name: Roles.USER } });
    const users = manager.getRepository(User);

    return users.save(
      users.create({
        email: profile.email,
        name: profile.name ?? profile.email,
        avatar: profile.picture,
        password: null,
        emailVerified: true,
        roles: [role]
      })
    );
  }
}
