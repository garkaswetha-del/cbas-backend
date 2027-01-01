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
    // batch_id is a plain varchar column (no FK), so guard against blank/non-uuid values
    // before casting — a bad cast on any row fails the whole UPDATE.
    await queryRunner.query(`
      UPDATE "hr_applicants" a
      SET "batch_date" = COALESCE(b.start_date, b.created_at::date)
      FROM "hr_batches" b
      WHERE a.batch_date IS NULL
        AND a.batch_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND a.batch_id::uuid = b.id
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "hr_applicants" DROP COLUMN IF EXISTS "batch_date"`);
  }
}
