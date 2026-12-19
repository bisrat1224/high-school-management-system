import { Role } from '../../../config/roles.enum.js';
import type { User } from '../../user.entity.js';

/**
 * Public-safe user response DTO returned by auth endpoints.
 * Explicitly omits passwordHash and lockout internals so secrets never leak.
 */
export class AuthUserResponseDTO {
  id: string;
  username: string | null;
  firstName: string;
  fathersName: string;
  grandFathersname: string;
  role: Role;
  email: string | null;
  isActive: boolean;
}

export function toAuthUserResponse(user: User): AuthUserResponseDTO {
  return {
    id: user.id,
    username: user.username,
    firstName: user.firstName,
    fathersName: user.fathersName,
    grandFathersname: user.grandFathersname,
    role: user.role,
    email: user.email,
    isActive: user.isActive,
  };
}
