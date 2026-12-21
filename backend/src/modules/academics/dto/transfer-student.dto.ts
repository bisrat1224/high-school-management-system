import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { EnrollmentTransferType } from '../enrollment-transfer.entity.js';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class TransferStudentDTO {
  @IsIn([
    EnrollmentTransferType.TRANSFER_INTERNAL,
    EnrollmentTransferType.TRANSFER_EXTERNAL,
  ])
  type:
    | EnrollmentTransferType.TRANSFER_INTERNAL
    | EnrollmentTransferType.TRANSFER_EXTERNAL;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  effectiveAcademicYear: string;

  @IsOptional()
  @IsUUID()
  classId?: string;

  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(150)
  destinationSchool?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class PromoteStudentDTO {
  @IsUUID()
  classId: string;

  @IsUUID()
  sectionId: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  effectiveAcademicYear: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500)
  reason?: string;
}
