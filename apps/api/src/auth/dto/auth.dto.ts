import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/** The same address typed with capitals or spaces is the same account. */
export const CleanEmail = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));

export class SignInDto {
  @ApiProperty({ example: 'ana@example.com' })
  @CleanEmail()
  @IsEmail({}, { message: 'Enter an email address' })
  @MaxLength(254)
  email!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(200)
  password!: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MaxLength(200)
  currentPassword!: string;

  @ApiProperty({ minLength: 12 })
  @IsString()
  @MinLength(12, { message: 'The new password needs at least 12 characters' })
  @MaxLength(200)
  newPassword!: string;
}
