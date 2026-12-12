import { MigrationInterface, QueryRunner } from 'typeorm';

// Nullable — null means "go by video completion" (today's behaviour); true/false
// means an admin has manually overridden the induction-complete status.
export class AddInductionOverride1807000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "hr_applicants" ADD COLUMN IF NOT EXISTS "induction_override" boolean
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "hr_applicants" DROP COLUMN IF EXISTS "induction_override"`);
  }
}
