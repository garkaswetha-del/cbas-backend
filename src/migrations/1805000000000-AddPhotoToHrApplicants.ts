import { MigrationInterface, QueryRunner } from 'typeorm';

// Nullable, additive — one photo per candidate, uploaded once, shown throughout hiring.
export class AddPhotoToHrApplicants1805000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "hr_applicants" ADD COLUMN IF NOT EXISTS "photo" text
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "hr_applicants" DROP COLUMN IF EXISTS "photo"`);
  }
}
