import type { AuthenticatedUserDTO } from '../dto/authenticated-user.dto.js';

/**
 * Augments @nestjs/authentication so @CurrentUser(), AuthenticationContext,
 * and credential providers use AuthenticatedUserDTO across the app.
 */
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthenticatedUserDTO;
  }
}
