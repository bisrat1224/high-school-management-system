import { IsNotEmpty, IsString } from 'class-validator';

/**
 * Request body DTO for rotating or revoking a refresh token.
 */
export class RefreshTokenDTO {
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}
