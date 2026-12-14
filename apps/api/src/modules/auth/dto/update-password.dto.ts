import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdatePasswordDto {
  @ApiPropertyOptional({ example: 'currentSecret123', description: 'Required when the account already has a password' })
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @ApiProperty({ example: 'newSecret123', minLength: 8, maxLength: 128 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}
