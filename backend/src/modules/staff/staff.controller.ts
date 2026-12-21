import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Permission } from '../auth/config/permissions.js';
import { RequirePermissions } from '../auth/decorators/rbac.decorators.js';
import type { AuthenticatedUserDTO } from '../auth/dto/authenticated-user.dto.js';
import { RbacGuard } from '../auth/guards/rbac.guard.js';
import {
  CreateStaffProfileDTO,
  CreateSubjectDTO,
  CreateTeachingAssignmentDTO,
  UpdateStaffProfileDTO,
  UpdateSubjectDTO,
} from './staff.dto.js';
import { StaffService } from './staff.service.js';

@Controller()
@UseGuards(RbacGuard)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Get('staff')
  @RequirePermissions(Permission.STUDENTS_SEARCH)
  findStaff(
    @CurrentUser() user: AuthenticatedUserDTO,
    @Query('q') query?: string,
  ) {
    return this.staffService.findStaff(user, query);
  }

  @Get('staff/teachers')
  @RequirePermissions(Permission.STUDENTS_SEARCH)
  findTeachers() {
    return this.staffService.findTeachers();
  }

  @Post('staff')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(Permission.USERS_CREATE)
  createStaffProfile(@Body() dto: CreateStaffProfileDTO) {
    return this.staffService.createStaffProfile(dto);
  }

  @Patch('staff/:id')
  @RequirePermissions(Permission.USERS_UPDATE)
  updateStaffProfile(
    @Param('id') id: string,
    @Body() dto: UpdateStaffProfileDTO,
  ) {
    return this.staffService.updateStaffProfile(id, dto);
  }

  @Get('subjects')
  findSubjects(
    @CurrentUser() user: AuthenticatedUserDTO,
    @Query('gradeLevel') gradeLevel?: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    const parsedGrade =
      gradeLevel !== undefined && gradeLevel !== ''
        ? Number(gradeLevel)
        : undefined;
    return this.staffService.findSubjects(user, {
      gradeLevel:
        parsedGrade !== undefined && Number.isFinite(parsedGrade)
          ? parsedGrade
          : undefined,
      includeInactive: includeInactive === 'true',
    });
  }

  @Post('subjects')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(Permission.CLASSES_MANAGE)
  createSubject(@Body() dto: CreateSubjectDTO) {
    return this.staffService.createSubject(dto);
  }

  @Patch('subjects/:id')
  @RequirePermissions(Permission.CLASSES_MANAGE)
  updateSubject(@Param('id') id: string, @Body() dto: UpdateSubjectDTO) {
    return this.staffService.updateSubject(id, dto);
  }

  @Delete('subjects/:id')
  @RequirePermissions(Permission.CLASSES_MANAGE)
  removeSubject(@Param('id') id: string) {
    return this.staffService.removeSubject(id);
  }

  @Get('teaching-assignments')
  findAssignments(
    @CurrentUser() user: AuthenticatedUserDTO,
    @Query('academicYear') academicYear?: string,
    @Query('gradeLevel') gradeLevel?: string,
    @Query('teacherId') teacherId?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    const parsedGrade =
      gradeLevel !== undefined && gradeLevel !== ''
        ? Number(gradeLevel)
        : undefined;
    return this.staffService.findAssignments(user, {
      academicYear: academicYear || undefined,
      gradeLevel:
        parsedGrade !== undefined && Number.isFinite(parsedGrade)
          ? parsedGrade
          : undefined,
      teacherId: teacherId || undefined,
      subjectId: subjectId || undefined,
    });
  }

  @Post('teaching-assignments')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(Permission.CLASSES_MANAGE)
  createAssignment(@Body() dto: CreateTeachingAssignmentDTO) {
    return this.staffService.createAssignment(dto);
  }

  @Delete('teaching-assignments/:id')
  @RequirePermissions(Permission.CLASSES_MANAGE)
  removeAssignment(@Param('id') id: string) {
    return this.staffService.removeAssignment(id);
  }
}
