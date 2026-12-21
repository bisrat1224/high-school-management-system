import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Permission } from '../../auth/config/permissions.js';
import { RequirePermissions } from '../../auth/decorators/rbac.decorators.js';
import type { AuthenticatedUserDTO } from '../../auth/dto/authenticated-user.dto.js';
import { RbacGuard } from '../../auth/guards/rbac.guard.js';
import { LinkGuardianDTO } from '../dto/link-guardian.dto.js';
import { UpdateGuardianNotificationDTO } from '../dto/update-guardian-notification.dto.js';
import { GuardiansService } from '../services/guardians.service.js';

/**
 * Pure routing layer for guardian-student verification links and notification preferences (US-06).
 */
@Controller('guardians')
@UseGuards(RbacGuard)
export class GuardiansController {
  constructor(private readonly guardiansService: GuardiansService) {}

  @Post('links')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(Permission.STUDENTS_UPDATE)
  linkGuardian(@Body() dto: LinkGuardianDTO) {
    return this.guardiansService.linkGuardian(dto);
  }

  @Patch('links/:linkId/verify')
  @RequirePermissions(Permission.STUDENTS_UPDATE)
  verifyLink(
    @Param('linkId') linkId: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.guardiansService.verifyLink(linkId, user);
  }

  // Ownership check enforced in GuardiansService.updateNotificationPreference
  @Patch('links/:linkId/notifications')
  updateNotificationPreference(
    @Param('linkId') linkId: string,
    @Body() dto: UpdateGuardianNotificationDTO,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.guardiansService.updateNotificationPreference(
      linkId,
      dto.notificationsEnabled,
      user,
    );
  }

  @Get('me/links')
  getMyLinks(@CurrentUser() user: AuthenticatedUserDTO) {
    return this.guardiansService.findLinksForCurrentGuardian(user);
  }

  @Get('students/:studentId/links')
  @RequirePermissions(Permission.STUDENTS_SEARCH)
  getLinksForStudent(@Param('studentId') studentId: string) {
    return this.guardiansService.findLinksForStudent(studentId);
  }
}
