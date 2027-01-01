import { MigrationInterface, QueryRunner } from 'typeorm';

// Softcopy upload fields — same data-URI-in-text-column pattern already used for
// HrApplicant.resume_file/photo. Brand new fields, nothing to backfill.
export class AddApplicationFormAndWrittenTestFiles1813000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "hr_applicants" ADD COLUMN IF NOT EXISTS "application_form_file" text
    `);
    await queryRunner.query(`
      ALTER TABLE "hr_interviews" ADD COLUMN IF NOT EXISTS "written_test_file" text
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "hr_applicants" DROP COLUMN IF EXISTS "application_form_file"`);
    await queryRunner.query(`ALTER TABLE "hr_interviews" DROP COLUMN IF EXISTS "written_test_file"`);
  }
}
