import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/**
 * Request body DTO for creating a section within a class (US-03).
 */
export class CreateSectionDTO {
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  name: string;

  @IsUUID()
  classId: string;

  @IsOptional()
  @IsUUID()
  homeroomTeacherId?: string;
}
