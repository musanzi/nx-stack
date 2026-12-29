import { Command } from '@nestjs/cqrs';
import { StoredUpload } from '@nestjs/storage';
import { IUserResponse } from '../../interfaces';

export class UploadUserAvatar extends Command<IUserResponse> {
  constructor(
    public readonly userId: string,
    public readonly file?: StoredUpload
  ) {
    super();
  }
}
