import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EnrollmentStatus } from '../../../config/enrollment-status.enum.js';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/**
 * Request body DTO for registering a student profile and initial class enrollment (US-03).
 */
export class CreateStudentDTO {
  @IsUUID()
  userId: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  studentId: string;

  @IsInt()
  @Min(9)
  @Max(12)
  gradeLevel: number;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  section: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  academicYear: string;

  @IsUUID()
  classId: string;

  @IsUUID()
  sectionId: string;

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
