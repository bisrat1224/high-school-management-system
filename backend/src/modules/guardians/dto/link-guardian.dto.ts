import { IsBoolean, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { GuardianRelationship } from '../../../config/guardian-relationship.enum.js';

/**
 * Request body DTO for linking a guardian to a student (US-06, BR29).
 */
export class LinkGuardianDTO {
  @IsUUID()
  studentId: string;

  @IsUUID()
  guardianId: string;

  @IsEnum(GuardianRelationship)
  relationship: GuardianRelationship;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsBoolean()
  notificationsEnabled?: boolean;
}
