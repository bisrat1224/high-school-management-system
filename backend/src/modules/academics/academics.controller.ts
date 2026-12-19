import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Permission } from '../auth/config/permissions.js';
import { RequirePermissions } from '../auth/decorators/rbac.decorators.js';
import { RbacGuard } from '../auth/guards/rbac.guard.js';
import { AcademicsService } from './academics.service.js';
import { CreateClassDTO } from './dto/create-class.dto.js';
import { CreateEnrollmentDTO } from './dto/create-enrollment.dto.js';
import { CreateSectionDTO } from './dto/create-section.dto.js';

/**
 * Pure routing layer for class, section, enrollment, and roster endpoints (US-03).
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

  @Post('classes')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(Permission.CLASSES_MANAGE)
  createClass(@Body() dto: CreateClassDTO) {
    return this.academicsService.createClass(dto);
  }

  @Get('classes/:classId/sections')
  @RequirePermissions(Permission.CLASSES_MANAGE)
  getSections(@Param('classId') classId: string) {
    return this.academicsService.findSectionsByClass(classId);
  }

  @Post('sections')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(Permission.CLASSES_MANAGE)
  createSection(@Body() dto: CreateSectionDTO) {
    return this.academicsService.createSection(dto);
  }

  @Get('classes/:classId/enrollments')
  @RequirePermissions(Permission.ENROLLMENTS_MANAGE)
  getEnrollments(@Param('classId') classId: string) {
    return this.academicsService.findEnrollmentsByClass(classId);
  }

  @Get('classes/:classId/roster')
  @RequirePermissions(Permission.STUDENTS_SEARCH)
  getClassRoster(
    @Param('classId') classId: string,
    @Query('sectionId') sectionId?: string,
  ) {
    return this.academicsService.getClassRoster(classId, sectionId);
  }

  @Post('enrollments')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(Permission.ENROLLMENTS_MANAGE)
  createEnrollment(@Body() dto: CreateEnrollmentDTO) {
    return this.academicsService.createEnrollment(dto);
  }
}
