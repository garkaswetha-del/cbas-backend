import { MigrationInterface, QueryRunner } from 'typeorm';

// Finer-grained than school_stage (which grade(s) within a stage) — nullable, additive.
export class AddApplicantGrade1809000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "hr_applicants" ADD COLUMN IF NOT EXISTS "grade" text
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "hr_applicants" DROP COLUMN IF EXISTS "grade"`);
  }
}
