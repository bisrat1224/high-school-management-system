import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Subcity } from '../../../config/location.enum.js';
import { Role } from '../../../config/roles.enum.js';
import { Sex } from '../../../config/sex.enum.js';
import {
  PASSWORD_COMPLEXITY_REGEX,
  PASSWORD_MIN_LENGTH,
} from '../config/auth.constants.js';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeEthiopianPhone({ value }: TransformFnParams): unknown {
  if (typeof value !== 'string') {
    return value;
  }
  const cleaned = value.trim().replace(/[\s()-]/g, '');
  if (/^0[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned.slice(1)}`;
  }
  return cleaned;
}

/**
 * Request body DTO for admin/clerk account creation (SRS US-01 and NFR-9.2).
 */
export class RegisterUserDTO {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  username: string;

  // Enforce 8+ chars with lowercase, uppercase, number, and special char (spaces allowed)
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @Matches(PASSWORD_COMPLEXITY_REGEX, {
    message:
      'Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character (spaces are allowed)',
  })
  password: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  firstName: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  fathersName: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  grandFathersname: string;

  @IsEnum(Role)
  role: Role;

  @IsDateString()
  DOB: string;

  @IsEnum(Sex)
  sex: Sex;

  @Transform(normalizeEthiopianPhone)
  @IsPhoneNumber('ET')
  phoneNumber: string;

  @IsOptional()
  @Transform(trimString)
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsEnum(Subcity)
  subcity: Subcity;

  @IsInt()
  @Min(1)
  woreda: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(20)
  faydaNo?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
