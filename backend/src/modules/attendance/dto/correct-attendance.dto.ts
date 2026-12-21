import { Transform, type TransformFnParams } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { AttendanceStatus } from '../attendance.entity.js';

function trimString({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

/**
 * Request body DTO for correcting a saved attendance record with a required reason (SRS BR14).
 */
export class CorrectAttendanceDTO {
  @IsEnum(AttendanceStatus)
  status: AttendanceStatus;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty({ message: 'A non-empty correction reason is required' })
  @MaxLength(500)
  reason: string;
}
