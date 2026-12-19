import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Class } from '../academics/class.entity.js';
import { Enrollment } from '../academics/enrollment.entity.js';
import { Section } from '../academics/section.entity.js';
import { AuthModule } from '../auth/auth.module.js';
import { Guardian } from '../guardians/guardian.entity.js';
import { StudentGuardian } from '../guardians/student-guardian.entity.js';
import { User } from '../user.entity.js';
import { StudentsController } from './controllers/students.controller.js';
import { StudentsService } from './services/students.service.js';
import { Student } from './student.entity.js';

/**
 * StudentsModule manages student profiles, initial enrollment, and scoped search (US-03).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Student,
      User,
      Class,
      Section,
      Enrollment,
      Guardian,
      StudentGuardian,
    ]),
    AuthModule,
  ],
  controllers: [StudentsController],
  providers: [StudentsService],
  exports: [TypeOrmModule, StudentsService],
})
export class StudentsModule {}
