import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAttendanceAuditLogs1797679669298 implements MigrationInterface {
    name = 'AddAttendanceAuditLogs1797679669298'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."attendance_audit_logs_previous_status_enum" AS ENUM('PRESENT', 'ABSENT')`);
        await queryRunner.query(`CREATE TYPE "public"."attendance_audit_logs_new_status_enum" AS ENUM('PRESENT', 'ABSENT')`);
        await queryRunner.query(`CREATE TABLE "attendance_audit_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "attendance_id" uuid NOT NULL, "previous_status" "public"."attendance_audit_logs_previous_status_enum", "new_status" "public"."attendance_audit_logs_new_status_enum" NOT NULL, "reason" text, "changed_by_id" uuid NOT NULL, "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_240ecbda21c739cbe3ed70b7db6" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "attendance_audit_logs" ADD CONSTRAINT "FK_8d3f1fa7853ae60b97eb4909c07" FOREIGN KEY ("attendance_id") REFERENCES "attendance"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "attendance_audit_logs" ADD CONSTRAINT "FK_ac0e58fcb358902c2785a7c3e7d" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "attendance_audit_logs" DROP CONSTRAINT "FK_ac0e58fcb358902c2785a7c3e7d"`);
        await queryRunner.query(`ALTER TABLE "attendance_audit_logs" DROP CONSTRAINT "FK_8d3f1fa7853ae60b97eb4909c07"`);
        await queryRunner.query(`DROP TABLE "attendance_audit_logs"`);
        await queryRunner.query(`DROP TYPE "public"."attendance_audit_logs_new_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."attendance_audit_logs_previous_status_enum"`);
    }

}
