import { MigrationInterface, QueryRunner } from 'typeorm';

// Three application-stage verification checks (background, salary slip, previous
// employer), each a boolean + its own comment column. Additive, defaults to unchecked.
export class AddApplicantVerifications1808000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "hr_applicants"
        ADD COLUMN IF NOT EXISTS "background_verified" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "background_verified_notes" text,
        ADD COLUMN IF NOT EXISTS "salary_slip_verified" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "salary_slip_verified_notes" text,
        ADD COLUMN IF NOT EXISTS "previous_employer_verified" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "previous_employer_verified_notes" text
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "hr_applicants"
        DROP COLUMN IF EXISTS "background_verified",
        DROP COLUMN IF EXISTS "background_verified_notes",
        DROP COLUMN IF EXISTS "salary_slip_verified",
        DROP COLUMN IF EXISTS "salary_slip_verified_notes",
        DROP COLUMN IF EXISTS "previous_employer_verified",
        DROP COLUMN IF EXISTS "previous_employer_verified_notes"
    `);
  }
}
