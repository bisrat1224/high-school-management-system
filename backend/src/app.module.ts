import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createDataSourceOptions } from './config/data-source.js';
import { AcademicsModule } from './modules/academics/academics.module.js';
import { AttendanceModule } from './modules/attendance/attendance.module.js';
import { createAuthenticationOptions } from './modules/auth/config/auth.config.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { GradesModule } from './modules/grades/grades.module.js';
import { GuardiansModule } from './modules/guardians/guardians.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { StaffModule } from './modules/staff/staff.module.js';
import { StudentsModule } from './modules/students/students.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    // Register AuthenticationModule before feature modules so its global guard runs first
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createAuthenticationOptions(config),
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...createDataSourceOptions({
          DATABASE_URL: config.get<string>('DATABASE_URL'),
          DB_HOST: config.get<string>('DB_HOST'),
          DB_PORT: config.get<string>('DB_PORT'),
          DB_USERNAME: config.get<string>('DB_USERNAME'),
          DB_PASSWORD: config.get<string>('DB_PASSWORD'),
          DB_NAME: config.get<string>('DB_NAME'),
          DB_LOGGING: config.get<string>('DB_LOGGING'),
          DB_SSL: config.get<string>('DB_SSL'),
          NODE_ENV: config.get<string>('NODE_ENV'),
        }),
        autoLoadEntities: true,
      }),
    }),
    AuthModule,
    StaffModule,
    AcademicsModule,
    StudentsModule,
    GuardiansModule,
    AttendanceModule,
    GradesModule,
    NotificationsModule,
  ],
})
export class AppModule {}
