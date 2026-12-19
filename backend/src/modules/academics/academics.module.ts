import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { AcademicsController } from './academics.controller.js';
import { AcademicsService } from './academics.service.js';
import { Class } from './class.entity.js';
import { Enrollment } from './enrollment.entity.js';
import { Section } from './section.entity.js';

/**
 * AcademicsModule manages classes, sections, and student enrollments.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Class, Section, Enrollment]), AuthModule],
  controllers: [AcademicsController],
  providers: [AcademicsService],
  exports: [TypeOrmModule, AcademicsService],
})
export class AcademicsModule {}
