import { applyDecorators, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { uploadToDisk } from '@nestjs/storage';
import { AVATARS_DISK } from '@api/shared/config';
import { AVATAR_UPLOAD_POLICY } from '../helpers';
import { AvatarUploadErrorInterceptor } from '../interceptors';

export function AvatarUpload(): MethodDecorator {
  return applyDecorators(
    UseInterceptors(
      AvatarUploadErrorInterceptor,
      FileInterceptor('avatar', {
        storage: uploadToDisk({ disk: AVATARS_DISK, contentTypes: AVATAR_UPLOAD_POLICY.contentTypes }),
        limits: { fileSize: AVATAR_UPLOAD_POLICY.maxBytes, files: 1 }
      })
    )
  );
}
