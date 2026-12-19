import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { Permission } from '../auth/config/permissions.js';
import { RequirePermissions } from '../auth/decorators/rbac.decorators.js';
import { RbacGuard } from '../auth/guards/rbac.guard.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Exposes notification endpoints protected by RbacGuard.
 */
@Controller('notifications')
@UseGuards(RbacGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('recipient/:recipientId')
  @RequirePermissions(Permission.NOTIFICATIONS_VIEW)
  getForRecipient(@Param('recipientId') recipientId: string) {
    return this.notificationsService.findByRecipient(recipientId);
  }
}
