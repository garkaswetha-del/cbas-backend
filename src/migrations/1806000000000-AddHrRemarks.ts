import { MigrationInterface, QueryRunner } from 'typeorm';

const DEFAULT_REMARKS = [
  'Good', 'Pending', 'Selected', 'Not selected',
  'Communication not up to the mark', 'Good communication',
  'Good content knowledge', 'Poor content knowledge',
];

export class AddHrRemarks1806000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "hr_remarks" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "text" character varying NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    for (const text of DEFAULT_REMARKS) {
      await queryRunner.query(
        `INSERT INTO "hr_remarks" ("text") SELECT $1 WHERE NOT EXISTS (SELECT 1 FROM "hr_remarks" WHERE "text" = $1)`,
        [text],
      );
    }
    await queryRunner.query(`
      ALTER TABLE "hr_interviews" ADD COLUMN IF NOT EXISTS "oral_remarks" text
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "hr_interviews" DROP COLUMN IF EXISTS "oral_remarks"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "hr_remarks"`);
  }
}
