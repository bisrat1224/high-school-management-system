import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Role } from '../../config/roles.enum.js';
import { RequireRoles } from '../auth/decorators/rbac.decorators.js';
import type { AuthenticatedUserDTO } from '../auth/dto/authenticated-user.dto.js';
import { RbacGuard } from '../auth/guards/rbac.guard.js';
import {
  CreateAssessmentDTO,
  PublishGradesDTO,
  UpdateAssessmentDTO,
  UpsertMarksDTO,
} from './grades.dto.js';
import { GradesService } from './grades.service.js';

function parseSemester(raw?: string): number {
  if (!raw) return 1;
  const parsed = Number(raw);
  if (parsed !== 1 && parsed !== 2) {
    throw new BadRequestException('semester must be 1 or 2');
  }
  return parsed;
}

@Controller()
@UseGuards(RbacGuard)
export class GradesController {
  constructor(private readonly gradesService: GradesService) {}

  @Get('assessments')
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  listAssessments(
    @CurrentUser() user: AuthenticatedUserDTO,
    @Query('classId') classId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('academicYear') academicYear?: string,
    @Query('semester') semester?: string,
  ) {
    return this.gradesService.listAssessments(
      {
        classId: classId || undefined,
        subjectId: subjectId || undefined,
        academicYear: academicYear || undefined,
        semester: semester ? parseSemester(semester) : undefined,
      },
      user,
    );
  }

  @Post('assessments')
  @HttpCode(HttpStatus.CREATED)
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  createAssessment(
    @Body() dto: CreateAssessmentDTO,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.gradesService.createAssessment(dto, user);
  }

  @Patch('assessments/:id')
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  updateAssessment(
    @Param('id') id: string,
    @Body() dto: UpdateAssessmentDTO,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.gradesService.updateAssessment(id, dto, user);
  }

  @Delete('assessments/:id')
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  deleteAssessment(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.gradesService.deleteAssessment(id, user);
  }

  @Get('assessments/:id/marks')
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  getAssessmentMarks(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.gradesService.getAssessmentMarks(id, user);
  }

  @Put('assessments/:id/marks')
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  upsertMarks(
    @Param('id') id: string,
    @Body() dto: UpsertMarksDTO,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.gradesService.upsertMarks(id, dto, user);
  }

  @Get('assessments/:id/audit')
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  getAssessmentAudit(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.gradesService.getAssessmentAudit(id, user);
  }

  @Delete('marks/:id')
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  deleteMark(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.gradesService.deleteMark(id, user);
  }

  @Get('marks/:id/audit')
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  getMarkAudit(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.gradesService.getMarkAudit(id, user);
  }

  @Get('grades/class')
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  getClassGradebook(
    @CurrentUser() user: AuthenticatedUserDTO,
    @Query('classId') classId: string,
    @Query('subjectId') subjectId: string,
    @Query('academicYear') academicYear: string,
    @Query('semester') semester?: string,
  ) {
    if (!classId || !subjectId || !academicYear) {
      throw new BadRequestException(
        'classId, subjectId, and academicYear are required',
      );
    }
    return this.gradesService.getClassGradebook(
      {
        classId,
        subjectId,
        academicYear,
        semester: parseSemester(semester),
      },
      user,
    );
  }

  @Post('grades/publish')
  @HttpCode(HttpStatus.OK)
  @RequireRoles(Role.SCHOOL_ADMINISTRATOR, Role.TEACHER)
  publishGrades(
    @Body() dto: PublishGradesDTO,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.gradesService.setPublicationStatus(dto, user);
  }

  @Get('grades/me')
  getMyGrades(
    @CurrentUser() user: AuthenticatedUserDTO,
    @Query('academicYear') academicYear?: string,
    @Query('semester') semester?: string,
  ) {
    return this.gradesService.getMyGrades(
      user,
      academicYear || undefined,
      parseSemester(semester),
    );
  }

  @Get('grades/student/:studentId')
  getStudentGrades(
    @Param('studentId') studentId: string,
    @CurrentUser() user: AuthenticatedUserDTO,
    @Query('academicYear') academicYear?: string,
    @Query('semester') semester?: string,
  ) {
    return this.gradesService.getStudentGrades(
      studentId,
      user,
      academicYear || undefined,
      parseSemester(semester),
    );
  }
}
