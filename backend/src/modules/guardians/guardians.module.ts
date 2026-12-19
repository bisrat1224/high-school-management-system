import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { Student } from '../students/student.entity.js';
import { GuardiansController } from './controllers/guardians.controller.js';
import { Guardian } from './guardian.entity.js';
import { GuardiansService } from './services/guardians.service.js';
import { StudentGuardian } from './student-guardian.entity.js';

/**
 * GuardiansModule manages parent-student verification links and notification preferences (US-06).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Guardian, StudentGuardian, Student]),
    AuthModule,
  ],
  controllers: [GuardiansController],
  providers: [GuardiansService],
  exports: [TypeOrmModule, GuardiansService],
})
export class GuardiansModule {}
