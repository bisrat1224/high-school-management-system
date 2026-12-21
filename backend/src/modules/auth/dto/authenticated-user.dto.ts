import { Role } from '../../../config/roles.enum.js';

/**
 * DTO representing the authenticated user attached to an HTTP request.
 */
export class AuthenticatedUserDTO {
  id: string;
  isActive: boolean;
  username?: string | null;
  firstName?: string;
  fathersName?: string;
  grandFathersname?: string;
  email?: string | null;
  role?: Role;
  roles?: Role[];
  permissions?: string[];
}
