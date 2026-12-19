import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Permission } from '../auth/config/permissions.js';
import { RequirePermissions } from '../auth/decorators/rbac.decorators.js';
import type { AuthenticatedUserDTO } from '../auth/dto/authenticated-user.dto.js';
import { RbacGuard } from '../auth/guards/rbac.guard.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Pure routing layer for absence and system notifications (US-06).
 */
@Controller('notifications')
@UseGuards(RbacGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('recipient/:recipientId')
  @RequirePermissions(Permission.NOTIFICATIONS_VIEW)
  getForRecipient(
    @Param('recipientId') recipientId: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.notificationsService.findByRecipient(recipientId, user);
  }
}
