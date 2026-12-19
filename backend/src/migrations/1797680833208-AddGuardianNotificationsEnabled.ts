import { MigrationInterface, QueryRunner } from "typeorm";

export class AddGuardianNotificationsEnabled1797680833208 implements MigrationInterface {
    name = 'AddGuardianNotificationsEnabled1797680833208'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "student_guardians" ADD "notifications_enabled" boolean NOT NULL DEFAULT true`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "student_guardians" DROP COLUMN "notifications_enabled"`);
    }

}
