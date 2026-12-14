import type { ICreateUserDto, IUpdatePasswordDto } from '@nx-stack/api-contracts';

export type IProfileFormModel = Pick<ICreateUserDto, 'name' | 'email'>;

export type IUpdatePasswordFormModel = Required<IUpdatePasswordDto> & {
  confirmPassword: string;
};

export interface IProfileState {
  isUpdatingProfile: boolean;
  pendingEmailResent: boolean;
  isUpdatingProfileImage: boolean;
  isUpdatingPassword: boolean;
  profileUpdated: boolean;
  profileImageUpdated: boolean;
  passwordUpdated: boolean;
  profileError: string;
  profileImageError: string;
  passwordError: string;
}
