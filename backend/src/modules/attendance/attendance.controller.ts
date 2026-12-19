import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { Permission } from '../auth/config/permissions.js';
import { RequirePermissions } from '../auth/decorators/rbac.decorators.js';
import { RbacGuard } from '../auth/guards/rbac.guard.js';
import { AttendanceService } from './attendance.service.js';

/**
 * Exposes attendance endpoints protected by RbacGuard.
 */
@Controller('attendance')
@UseGuards(RbacGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('class/:classId')
  @RequirePermissions(Permission.ATTENDANCE_VIEW_SUMMARY)
  getClassAttendance(@Param('classId') classId: string, @Query('date') date: string) {
    return this.attendanceService.findByClassAndDate(classId, date);
  }

  @Get('student/:studentId')
  @RequirePermissions(Permission.ATTENDANCE_VIEW_OWN)
  getStudentAttendance(@Param('studentId') studentId: string) {
    return this.attendanceService.findByStudent(studentId);
  }
}
