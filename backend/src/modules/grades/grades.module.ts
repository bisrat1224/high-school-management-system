import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Class } from '../academics/class.entity.js';
import { Enrollment } from '../academics/enrollment.entity.js';
import { AuthModule } from '../auth/auth.module.js';
import { Guardian } from '../guardians/guardian.entity.js';
import { StudentGuardian } from '../guardians/student-guardian.entity.js';
import { Student } from '../students/student.entity.js';
import { Subject } from '../subjects/subject.entity.js';
import { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import { Teacher } from '../teachers/teacher.entity.js';
import { Assessment } from './assessment.entity.js';
import { GradePublication } from './grade-publication.entity.js';
import { GradesController } from './grades.controller.js';
import { GradesService } from './grades.service.js';
import { MarkAuditLog } from './mark-audit-log.entity.js';
import { Mark } from './mark.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Assessment,
      Mark,
      MarkAuditLog,
      GradePublication,
      Class,
      Subject,
      Enrollment,
      Student,
      Teacher,
      TeacherSubject,
      Guardian,
      StudentGuardian,
    ]),
    AuthModule,
  ],
  controllers: [GradesController],
  providers: [GradesService],
  exports: [TypeOrmModule, GradesService],
})
export class GradesModule {}
