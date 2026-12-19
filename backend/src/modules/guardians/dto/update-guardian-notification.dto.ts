import { IsBoolean } from 'class-validator';

/**
 * Request body DTO for toggling absence notifications on a guardian link (US-06).
 */
export class UpdateGuardianNotificationDTO {
  @IsBoolean()
  notificationsEnabled: boolean;
}
