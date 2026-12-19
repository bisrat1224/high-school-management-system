import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import type { TokenPair } from '@nestjs/authentication';
import type { AuthUserResponseDTO } from '../dto/auth-user-response.dto.js';
import { LoginDTO } from '../dto/login.dto.js';
import { RefreshTokenDTO } from '../dto/refresh-token.dto.js';
import { Public } from '../decorators/rbac.decorators.js';
import { TokensService } from '../services/tokens.service.js';

/**
 * Pure routing layer for Bearer JWT access + rotating refresh token endpoints.
 * All business logic lives in TokensService.
 */
@Public()
@Controller('auth/token')
export class TokensController {
  constructor(private readonly tokensService: TokensService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  issue(
    @Body() dto: LoginDTO,
  ): Promise<TokenPair & { user: AuthUserResponseDTO }> {
    return this.tokensService.issue(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshTokenDTO): Promise<TokenPair> {
    return this.tokensService.refresh(dto.refreshToken);
  }

  @Post('revoke')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(@Body() dto: RefreshTokenDTO): Promise<void> {
    return this.tokensService.revoke(dto.refreshToken);
  }
}
