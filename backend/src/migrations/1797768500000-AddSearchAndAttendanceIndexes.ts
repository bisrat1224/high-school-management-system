import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSearchAndAttendanceIndexes1797768500000
  implements MigrationInterface
{
  name = 'AddSearchAndAttendanceIndexes1797768500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_attendance_class_date" ON "attendance" ("class_id", "date")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_enrollments_class_section_status" ON "enrollments" ("class_id", "section_id", "status")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_students_grade_section" ON "students" ("grade_level", "section")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_students_grade_section"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_enrollments_class_section_status"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_attendance_class_date"`,
    );
  }
}
