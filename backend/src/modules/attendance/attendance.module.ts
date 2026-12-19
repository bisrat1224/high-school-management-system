import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { AttendanceController } from './attendance.controller.js';
import { Attendance } from './attendance.entity.js';
import { AttendanceService } from './attendance.service.js';

/**
 * AttendanceModule manages attendance recording and history.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Attendance]), AuthModule],
  controllers: [AttendanceController],
  providers: [AttendanceService],
  exports: [TypeOrmModule, AttendanceService],
})
export class AttendanceModule {}
