import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { AttendanceStatus } from '../attendance.entity.js';

/**
 * Single student entry within an attendance recording request (US-05).
 */
export class RecordAttendanceItemDTO {
  @IsUUID()
  studentId: string;

  @IsEnum(AttendanceStatus)
  status: AttendanceStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

/**
 * Request body DTO for single or bulk class attendance recording (US-05).
 */
export class RecordAttendanceDTO {
  @IsUUID()
  classId: string;

  @IsDateString()
  date: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RecordAttendanceItemDTO)
  records: RecordAttendanceItemDTO[];

  // When false or omitted, duplicate entries for the same student/class/date are blocked with 409
  @IsOptional()
  @IsBoolean()
  allowUpdate?: boolean;
}
