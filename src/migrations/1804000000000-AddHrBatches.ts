import { MigrationInterface, QueryRunner } from 'typeorm';

// New hr_batches table (groups candidates with a default interviewer per round so HR
// doesn't retype the same interviewer name for every candidate) + the batch_id tag on
// hr_applicants linking a candidate to one. Nullable, additive.
export class AddHrBatches1804000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "hr_batches" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" character varying NOT NULL,
        "start_date" date,
        "end_date" date,
        "written_interviewer" character varying,
        "oral_interviewer" character varying,
        "demo_interviewer" character varying,
        "created_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      ALTER TABLE "hr_applicants" ADD COLUMN IF NOT EXISTS "batch_id" character varying
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "hr_applicants" DROP COLUMN IF EXISTS "batch_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "hr_batches"`);
  }
}
