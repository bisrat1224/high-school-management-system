import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/**
 * Request body DTO for creating a grade-level class for an academic year (US-03).
 */
export class CreateClassDTO {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name: string;

  @IsInt()
  @Min(9)
  @Max(12)
  gradeLevel: number;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  academicYear: string;
}
