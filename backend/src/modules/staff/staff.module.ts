import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Subject } from '../subjects/subject.entity.js';
import { TeacherSubject } from '../subjects/teacher-subject.entity.js';
import { Teacher } from '../teachers/teacher.entity.js';
import { User } from '../user.entity.js';
import { StaffProfile } from './staff-profile.entity.js';
import { StaffController } from './staff.controller.js';
import { StaffService } from './staff.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StaffProfile,
      User,
      Teacher,
      Subject,
      TeacherSubject,
    ]),
    AuthModule,
  ],
  controllers: [StaffController],
  providers: [StaffService],
  exports: [TypeOrmModule, StaffService],
})
export class StaffModule {}
