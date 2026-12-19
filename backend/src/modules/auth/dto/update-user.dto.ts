import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Subcity } from '../../../config/location.enum.js';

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
 * Request body DTO for updating user account details (US-01).
 */
export class UpdateUserDTO {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  firstName?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  fathersName?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  grandFathersname?: string;

  @IsOptional()
  @Transform(normalizeEthiopianPhone)
  @IsPhoneNumber('ET')
  phoneNumber?: string;

  @IsOptional()
  @Transform(trimString)
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsEnum(Subcity)
  subcity?: Subcity;

  @IsOptional()
  @IsInt()
  @Min(1)
  woreda?: number;
}
