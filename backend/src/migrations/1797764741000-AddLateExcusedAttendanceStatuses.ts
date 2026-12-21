import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLateExcusedAttendanceStatuses1797764741000
  implements MigrationInterface
{
  name = 'AddLateExcusedAttendanceStatuses1797764741000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."attendance_status_enum" ADD VALUE IF NOT EXISTS 'LATE'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."attendance_status_enum" ADD VALUE IF NOT EXISTS 'EXCUSED'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."attendance_audit_logs_previous_status_enum" ADD VALUE IF NOT EXISTS 'LATE'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."attendance_audit_logs_previous_status_enum" ADD VALUE IF NOT EXISTS 'EXCUSED'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."attendance_audit_logs_new_status_enum" ADD VALUE IF NOT EXISTS 'LATE'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."attendance_audit_logs_new_status_enum" ADD VALUE IF NOT EXISTS 'EXCUSED'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."attendance_status_enum_old" AS ENUM('PRESENT', 'ABSENT')`,
    );
    await queryRunner.query(
      `ALTER TABLE "attendance" ALTER COLUMN "status" TYPE "public"."attendance_status_enum_old" USING "status"::text::"public"."attendance_status_enum_old"`,
    );
    await queryRunner.query(`DROP TYPE "public"."attendance_status_enum"`);
    await queryRunner.query(
      `ALTER TYPE "public"."attendance_status_enum_old" RENAME TO "attendance_status_enum"`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."attendance_audit_logs_previous_status_enum_old" AS ENUM('PRESENT', 'ABSENT')`,
    );
    await queryRunner.query(
      `ALTER TABLE "attendance_audit_logs" ALTER COLUMN "previous_status" TYPE "public"."attendance_audit_logs_previous_status_enum_old" USING "previous_status"::text::"public"."attendance_audit_logs_previous_status_enum_old"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."attendance_audit_logs_previous_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."attendance_audit_logs_previous_status_enum_old" RENAME TO "attendance_audit_logs_previous_status_enum"`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."attendance_audit_logs_new_status_enum_old" AS ENUM('PRESENT', 'ABSENT')`,
    );
    await queryRunner.query(
      `ALTER TABLE "attendance_audit_logs" ALTER COLUMN "new_status" TYPE "public"."attendance_audit_logs_new_status_enum_old" USING "new_status"::text::"public"."attendance_audit_logs_new_status_enum_old"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."attendance_audit_logs_new_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."attendance_audit_logs_new_status_enum_old" RENAME TO "attendance_audit_logs_new_status_enum"`,
    );
  }
}
