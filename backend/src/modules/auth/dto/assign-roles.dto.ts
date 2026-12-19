import { ArrayMinSize, IsArray, IsUUID } from 'class-validator';

/**
 * Request body DTO for assigning one or more RBAC roles to a user (US-01).
 */
export class AssignRolesDTO {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  roleIds: string[];
}
