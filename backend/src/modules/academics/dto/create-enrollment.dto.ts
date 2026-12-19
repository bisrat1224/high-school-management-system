import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { EnrollmentStatus } from '../../../config/enrollment-status.enum.js';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/**
 * Request body DTO for enrolling an existing student in a class and section (US-03).
 */
export class CreateEnrollmentDTO {
  @IsUUID()
  studentId: string;

  @IsUUID()
  classId: string;

  @IsUUID()
  sectionId: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  academicYear: string;

  @IsOptional()
  @IsEnum(EnrollmentStatus)
  status?: EnrollmentStatus;
}
