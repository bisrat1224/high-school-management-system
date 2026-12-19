import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Class } from '../academics/class.entity.js';
import { Enrollment } from '../academics/enrollment.entity.js';
import { Section } from '../academics/section.entity.js';
import { AuthModule } from '../auth/auth.module.js';
import { Guardian } from '../guardians/guardian.entity.js';
import { StudentGuardian } from '../guardians/student-guardian.entity.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { Student } from '../students/student.entity.js';
import { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import { Teacher } from '../teachers/teacher.entity.js';
import { AbsentDate } from './absent-date.entity.js';
import { AttendanceAuditLog } from './attendance-audit-log.entity.js';
import { AttendanceController } from './attendance.controller.js';
import { Attendance } from './attendance.entity.js';
import { AttendanceService } from './attendance.service.js';

/**
 * AttendanceModule manages attendance recording, summaries, audit logs, and history (US-05).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Attendance,
      AbsentDate,
      AttendanceAuditLog,
      Class,
      Section,
      Enrollment,
      Teacher,
      TeacherSubject,
      Student,
      Guardian,
      StudentGuardian,
    ]),
    AuthModule,
    NotificationsModule,
  ],
  controllers: [AttendanceController],
  providers: [AttendanceService],
  exports: [TypeOrmModule, AttendanceService],
})
export class AttendanceModule {}
