import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSprint2Schema1797770000000 implements MigrationInterface {
  name = 'AddSprint2Schema1797770000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."staff_profiles_employment_status_enum" AS ENUM('active', 'on_leave', 'inactive')`,
    );
    await queryRunner.query(
      `CREATE TABLE "staff_profiles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "staff_code" character varying(30) NOT NULL, "department" character varying(100), "position" character varying(100), "employment_status" "public"."staff_profiles_employment_status_enum" NOT NULL DEFAULT 'active', "leave_balance_days" smallint NOT NULL DEFAULT '0', "salary_grade_ref" character varying(50), "monthly_salary_ref" numeric(12,2), "hire_date" date, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_staff_profiles_user_id" UNIQUE ("user_id"), CONSTRAINT "UQ_staff_profiles_staff_code" UNIQUE ("staff_code"), CONSTRAINT "PK_staff_profiles" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "staff_profiles" ADD CONSTRAINT "FK_staff_profiles_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."assessments_type_enum" AS ENUM('quiz', 'test', 'assignment', 'midterm', 'final', 'other')`,
    );
    await queryRunner.query(
      `CREATE TABLE "assessments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "class_id" uuid NOT NULL, "subject_id" uuid NOT NULL, "academic_year" character varying(20) NOT NULL, "semester" smallint NOT NULL, "title" character varying(100) NOT NULL, "type" "public"."assessments_type_enum" NOT NULL DEFAULT 'test', "max_mark" numeric(6,2) NOT NULL, "weight" numeric(5,2) NOT NULL, "created_by_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_assessments" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_assessments_class_subject_term" ON "assessments" ("class_id", "subject_id", "academic_year", "semester")`,
    );
    await queryRunner.query(
      `ALTER TABLE "assessments" ADD CONSTRAINT "FK_assessments_class" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "assessments" ADD CONSTRAINT "FK_assessments_subject" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "assessments" ADD CONSTRAINT "FK_assessments_created_by" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TABLE "marks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "assessment_id" uuid NOT NULL, "student_id" uuid NOT NULL, "score" numeric(6,2) NOT NULL, "recorded_by_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_marks_assessment_student" UNIQUE ("assessment_id", "student_id"), CONSTRAINT "PK_marks" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_marks_student" ON "marks" ("student_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "marks" ADD CONSTRAINT "FK_marks_assessment" FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "marks" ADD CONSTRAINT "FK_marks_student" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "marks" ADD CONSTRAINT "FK_marks_recorded_by" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."mark_audit_logs_action_enum" AS ENUM('create', 'update', 'delete')`,
    );
    await queryRunner.query(
      `CREATE TABLE "mark_audit_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "mark_id" uuid, "assessment_id" uuid NOT NULL, "student_id" uuid NOT NULL, "action" "public"."mark_audit_logs_action_enum" NOT NULL, "old_score" numeric(6,2), "new_score" numeric(6,2), "changed_by_id" uuid NOT NULL, "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_mark_audit_logs" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_mark_audit_logs_assessment_student" ON "mark_audit_logs" ("assessment_id", "student_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "mark_audit_logs" ADD CONSTRAINT "FK_mark_audit_logs_mark" FOREIGN KEY ("mark_id") REFERENCES "marks"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "mark_audit_logs" ADD CONSTRAINT "FK_mark_audit_logs_assessment" FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "mark_audit_logs" ADD CONSTRAINT "FK_mark_audit_logs_student" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "mark_audit_logs" ADD CONSTRAINT "FK_mark_audit_logs_changed_by" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TABLE "grade_publications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "class_id" uuid NOT NULL, "subject_id" uuid NOT NULL, "academic_year" character varying(20) NOT NULL, "semester" smallint NOT NULL, "is_published" boolean NOT NULL DEFAULT false, "published_by_id" uuid, "published_at" TIMESTAMP WITH TIME ZONE, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_grade_publications_scope" UNIQUE ("class_id", "subject_id", "academic_year", "semester"), CONSTRAINT "PK_grade_publications" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "grade_publications" ADD CONSTRAINT "FK_grade_publications_class" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "grade_publications" ADD CONSTRAINT "FK_grade_publications_subject" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "grade_publications" ADD CONSTRAINT "FK_grade_publications_published_by" FOREIGN KEY ("published_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."enrollment_transfers_type_enum" AS ENUM('promotion', 'transfer_internal', 'transfer_external')`,
    );
    await queryRunner.query(
      `CREATE TABLE "enrollment_transfers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "student_id" uuid NOT NULL, "type" "public"."enrollment_transfers_type_enum" NOT NULL, "from_enrollment_id" uuid, "to_enrollment_id" uuid, "from_class_id" uuid, "to_class_id" uuid, "destination_school" character varying(150), "effective_academic_year" character varying(20) NOT NULL, "reason" text, "recorded_by_id" uuid NOT NULL, "recorded_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_enrollment_transfers" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_enrollment_transfers_student" ON "enrollment_transfers" ("student_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollment_transfers" ADD CONSTRAINT "FK_enrollment_transfers_student" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollment_transfers" ADD CONSTRAINT "FK_enrollment_transfers_from_enrollment" FOREIGN KEY ("from_enrollment_id") REFERENCES "enrollments"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollment_transfers" ADD CONSTRAINT "FK_enrollment_transfers_to_enrollment" FOREIGN KEY ("to_enrollment_id") REFERENCES "enrollments"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollment_transfers" ADD CONSTRAINT "FK_enrollment_transfers_from_class" FOREIGN KEY ("from_class_id") REFERENCES "classes"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollment_transfers" ADD CONSTRAINT "FK_enrollment_transfers_to_class" FOREIGN KEY ("to_class_id") REFERENCES "classes"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollment_transfers" ADD CONSTRAINT "FK_enrollment_transfers_recorded_by" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "enrollment_transfers"`);
    await queryRunner.query(`DROP TYPE "public"."enrollment_transfers_type_enum"`);
    await queryRunner.query(`DROP TABLE "grade_publications"`);
    await queryRunner.query(`DROP TABLE "mark_audit_logs"`);
    await queryRunner.query(`DROP TYPE "public"."mark_audit_logs_action_enum"`);
    await queryRunner.query(`DROP TABLE "marks"`);
    await queryRunner.query(`DROP TABLE "assessments"`);
    await queryRunner.query(`DROP TYPE "public"."assessments_type_enum"`);
    await queryRunner.query(`DROP TABLE "staff_profiles"`);
    await queryRunner.query(`DROP TYPE "public"."staff_profiles_employment_status_enum"`);
  }
}
