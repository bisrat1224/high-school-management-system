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
import { CurrentUser } from '@nestjs/authentication';
import { Permission } from '../auth/config/permissions.js';
import { RequirePermissions } from '../auth/decorators/rbac.decorators.js';
import type { AuthenticatedUserDTO } from '../auth/dto/authenticated-user.dto.js';
import { RbacGuard } from '../auth/guards/rbac.guard.js';
import { AttendanceService } from './attendance.service.js';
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

  @Get('class/:classId')
  @RequirePermissions(Permission.ATTENDANCE_VIEW_SUMMARY)
  getClassAttendance(
    @Param('classId') classId: string,
    @Query('date') date: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.attendanceService.findByClassAndDate(classId, date, user);
  }

  // Ownership, verified-guardian, and teacher-assignment scoping enforced inside AttendanceService
  @Get('student/:studentId')
  getStudentAttendance(
    @Param('studentId') studentId: string,
    @CurrentUser() user: AuthenticatedUserDTO,
  ) {
    return this.attendanceService.findByStudent(studentId, user);
  }

  @Get(':attendanceId/history')
  @RequirePermissions(Permission.ATTENDANCE_VIEW_SUMMARY)
  getAuditHistory(@Param('attendanceId') attendanceId: string) {
    return this.attendanceService.findAuditHistory(attendanceId);
  }
}
