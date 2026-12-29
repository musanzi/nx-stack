import { Module } from '@nestjs/common';
import { AvatarFilesController, UsersController } from './controllers';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities';
import { RolesModule } from '../roles';
import { Role } from '../roles/entities';
import { CommandHandlers } from './commands/handlers';
import { QueryHandlers } from './queries/handlers';
import { EventHandlers } from './events/handlers';
import { Mails } from './mails';

@Module({
  imports: [TypeOrmModule.forFeature([User, Role]), RolesModule],
  controllers: [UsersController, AvatarFilesController],
  providers: [...CommandHandlers, ...QueryHandlers, ...EventHandlers, ...Mails]
})
export class UsersModule {}
