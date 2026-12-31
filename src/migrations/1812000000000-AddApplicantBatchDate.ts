import { MigrationInterface, QueryRunner } from 'typeorm';

// Replaces the Batch entity/UI with a plain date directly on the applicant — grouping
// candidates interviewed together no longer needs a named batch record, just a date.
// The Batch table and hr_applicants.batch_id are left in place (unused) rather than
// dropped, so nothing already stored is destroyed.
export class AddApplicantBatchDate1812000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "hr_applicants" ADD COLUMN IF NOT EXISTS "batch_date" date
    `);
    // Preserve existing batch groupings as a plain date so nobody's current grouping
    // silently disappears when the Batch feature is retired.
    await queryRunner.query(`
      UPDATE "hr_applicants" a
      SET "batch_date" = COALESCE(b.start_date, b.created_at::date)
      FROM "hr_batches" b
      WHERE a.batch_id = b.id AND a.batch_date IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "hr_applicants" DROP COLUMN IF EXISTS "batch_date"`);
  }
}
