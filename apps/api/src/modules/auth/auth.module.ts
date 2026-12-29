import './authentication.types';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './controllers';
import { UsersModule } from '../users';
import { Role } from '../roles/entities';
import { User, UserIdentity } from '../users/entities';
import { CommandHandlers } from './commands/handlers';
import { QueryHandlers } from './queries/handlers';
import { EventHandlers } from './events/handlers';
import { Mails } from './mails';
import { AdminPolicy } from './policies';
import {
  AccountEmailVerificationProvider,
  AccountPasswordResetProvider,
  GoogleAccountResolver,
  PasswordVerifier,
  RedisAuthenticationStore,
  SessionAuthProvider,
  authenticationRedisProvider
} from './providers';

@Module({
  imports: [UsersModule, TypeOrmModule.forFeature([User, Role, UserIdentity])],
  controllers: [AuthController],
  providers: [
    authenticationRedisProvider,
    RedisAuthenticationStore,
    SessionAuthProvider,
    AccountPasswordResetProvider,
    AccountEmailVerificationProvider,
    GoogleAccountResolver,
    PasswordVerifier,
    AdminPolicy,
    ...CommandHandlers,
    ...QueryHandlers,
    ...EventHandlers,
    ...Mails
  ]
})
export class AuthModule {}
