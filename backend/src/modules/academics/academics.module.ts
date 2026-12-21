import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Guardian } from '../guardians/guardian.entity.js';
import { StudentGuardian } from '../guardians/student-guardian.entity.js';
import { Student } from '../students/student.entity.js';
import { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import { Teacher } from '../teachers/teacher.entity.js';
import { AcademicsController } from './academics.controller.js';
import { AcademicsService } from './academics.service.js';
import { Class } from './class.entity.js';
import { EnrollmentTransfer } from './enrollment-transfer.entity.js';
import { Enrollment } from './enrollment.entity.js';
import { Section } from './section.entity.js';

/**
 * AcademicsModule manages classes, sections, student enrollments, transfers, and rosters (US-03, BR19).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Class,
      Section,
      Enrollment,
      EnrollmentTransfer,
      Student,
      Teacher,
      TeacherSubject,
      Guardian,
      StudentGuardian,
    ]),
    AuthModule,
  ],
  controllers: [AcademicsController],
  providers: [AcademicsService],
  exports: [TypeOrmModule, AcademicsService],
})
export class AcademicsModule {}
