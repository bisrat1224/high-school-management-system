import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EnrollmentStatus } from '../../../config/enrollment-status.enum.js';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/**
 * Request body DTO for editing an existing student profile (US-03).
 */
export class UpdateStudentDTO {
  @IsOptional()
  @IsInt()
  @Min(9)
  @Max(12)
  gradeLevel?: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  section?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  academicYear?: string;

  @IsOptional()
  @IsEnum(EnrollmentStatus)
  enrollmentStatus?: EnrollmentStatus;

  @IsOptional()
  @IsBoolean()
  isClassRepresentative?: boolean;

  @IsOptional()
  @IsDateString()
  admissionDate?: string;
}
