import { LocalDisk, StorageModuleOptions } from '@nestjs/storage';
import { getUploadsPath } from './uploads-path';

export const AVATARS_DISK = 'profiles';

export function createStorageOptions(): StorageModuleOptions {
  return {
    disks: { [AVATARS_DISK]: new LocalDisk({ root: getUploadsPath(AVATARS_DISK) }) }
  };
}
