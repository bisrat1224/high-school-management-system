import {
  Body,
  Controller,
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
import { AttendanceService } from './attendance.service.js';
import { CorrectAttendanceDTO } from './dto/correct-attendance.dto.js';
import { RecordAttendanceDTO } from './dto/record-attendance.dto.js';

/**
 * Pure routing layer for attendance recording, history, summaries, and audit logs (US-05).
 */
@Controller('attendance')
@UseGuards(RbacGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(Permission.ATTENDANCE_RECORD)
  record(
    @Body() dto: RecordAttendanceDTO,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.attendanceService.recordAttendance(dto, user);
  }

  @Get('summary/daily')
  @RequirePermissions(Permission.ATTENDANCE_VIEW_SUMMARY)
  getDailySummary(@Query('date') date: string) {
    return this.attendanceService.getDailySummary(date);
  }

  @Get('class/:classId/summary')
  @RequirePermissions(Permission.ATTENDANCE_VIEW_SUMMARY)
  getClassSummary(
    @Param('classId') classId: string,
    @Query('date') date?: string,
  ) {
    return this.attendanceService.getClassSummary(classId, date);
  }

  @Get('me')
  getMyAttendance(
    @CurrentUser() user: AuthenticatedUserDTO,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.attendanceService.findForCurrentStudent(user, {
      fromDate,
      toDate,
    });
  }

  @Get('class/:classId')
  @RequirePermissions(Permission.ATTENDANCE_VIEW_SUMMARY)
  getClassAttendance(
    @Param('classId') classId: string,
    @Query('date') date?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @CurrentUser() user?: AuthenticatedUserDTO,
  ) {
    return this.attendanceService.findByClass(
      classId,
      { date, fromDate, toDate },
      user,
    );
  }

  // Ownership, verified-guardian, and teacher-assignment scoping enforced inside AttendanceService
  @Get('student/:studentId')
  getStudentAttendance(
    @Param('studentId') studentId: string,
    @CurrentUser() user: AuthenticatedUserDTO,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.attendanceService.findByStudent(studentId, user, {
      fromDate,
      toDate,
    });
  }

  @Patch(':attendanceId/correct')
  @RequirePermissions(Permission.ATTENDANCE_CORRECT)
  correctAttendance(
    @Param('attendanceId') attendanceId: string,
    @Body() dto: CorrectAttendanceDTO,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.attendanceService.correctAttendance(attendanceId, dto, user);
  }

  @Get(':attendanceId/history')
  @RequirePermissions(Permission.ATTENDANCE_VIEW_SUMMARY)
  getAuditHistory(
    @Param('attendanceId') attendanceId: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.attendanceService.findAuditHistory(attendanceId, user);
  }
}
