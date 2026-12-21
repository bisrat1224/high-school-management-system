import { Transform, type TransformFnParams, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EmploymentStatus } from './staff-profile.entity.js';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateStaffProfileDTO {
  @IsUUID()
  userId: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  staffCode: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  department?: string | null;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  position?: string | null;

  @IsOptional()
  @IsEnum(EmploymentStatus)
  employmentStatus?: EmploymentStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(365)
  leaveBalanceDays?: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(50)
  salaryGradeRef?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  monthlySalaryRef?: number | null;

  @IsOptional()
  @IsDateString()
  hireDate?: string | null;
}

export class UpdateStaffProfileDTO {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  department?: string | null;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  position?: string | null;

  @IsOptional()
  @IsEnum(EmploymentStatus)
  employmentStatus?: EmploymentStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(365)
  leaveBalanceDays?: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(50)
  salaryGradeRef?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  monthlySalaryRef?: number | null;

  @IsOptional()
  @IsDateString()
  hireDate?: string | null;
}

export class CreateSubjectDTO {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  gradeLevel: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  department?: string | null;
}

export class UpdateSubjectDTO {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  gradeLevel?: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  department?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateTeachingAssignmentDTO {
  @IsUUID()
  teacherId: string;

  @IsUUID()
  subjectId: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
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
}
