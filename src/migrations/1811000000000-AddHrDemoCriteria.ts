import { MigrationInterface, QueryRunner } from 'typeorm';

const DEFAULT_CRITERIA = [
  'Lesson Planning', 'Subject Knowledge', 'Classroom Management',
  'Student Engagement', 'Communication',
];

export class AddHrDemoCriteria1811000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "hr_demo_criteria" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "text" character varying NOT NULL UNIQUE,
        "created_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    for (const text of DEFAULT_CRITERIA) {
      await queryRunner.query(
        `INSERT INTO "hr_demo_criteria" ("text") VALUES ($1::character varying) ON CONFLICT ("text") DO NOTHING`,
        [text],
      );
    }
    await queryRunner.query(`
      ALTER TABLE "hr_interviews"
        ADD COLUMN IF NOT EXISTS "demo_evaluator_user_id" character varying,
        ADD COLUMN IF NOT EXISTS "demo_criteria_results" jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "hr_interviews"
        DROP COLUMN IF EXISTS "demo_evaluator_user_id",
        DROP COLUMN IF EXISTS "demo_criteria_results"
    `);
    await queryRunner.query(`DROP TABLE IF EXISTS "hr_demo_criteria"`);
  }
}
