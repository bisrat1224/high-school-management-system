import { IsBoolean } from 'class-validator';

/**
 * Request body DTO for activating or deactivating a user account (US-01).
 */
export class SetUserStatusDTO {
  @IsBoolean()
  isActive: boolean;
}
