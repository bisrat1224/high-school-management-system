import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { Permission } from '../auth/config/permissions.js';
import { RequirePermissions } from '../auth/decorators/rbac.decorators.js';
import { RbacGuard } from '../auth/guards/rbac.guard.js';
import { AcademicsService } from './academics.service.js';

/**
 * Exposes class, section, and enrollment endpoints protected by RbacGuard.
 */
@Controller('academics')
@UseGuards(RbacGuard)
export class AcademicsController {
  constructor(private readonly academicsService: AcademicsService) {}

  @Get('classes')
  @RequirePermissions(Permission.CLASSES_MANAGE)
  getClasses() {
    return this.academicsService.findAllClasses();
  }

  @Get('classes/:classId/sections')
  @RequirePermissions(Permission.CLASSES_MANAGE)
  getSections(@Param('classId') classId: string) {
    return this.academicsService.findSectionsByClass(classId);
  }

  @Get('classes/:classId/enrollments')
  @RequirePermissions(Permission.ENROLLMENTS_MANAGE)
  getEnrollments(@Param('classId') classId: string) {
    return this.academicsService.findEnrollmentsByClass(classId);
  }
}
