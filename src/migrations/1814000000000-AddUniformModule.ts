import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUniformModule1814000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const usersExists = await queryRunner.hasTable('users');
    if (usersExists) {
      await queryRunner.query(`ALTER TYPE users_role_enum ADD VALUE IF NOT EXISTS 'uniform_distribution'`);
      await queryRunner.query(`ALTER TYPE users_role_enum ADD VALUE IF NOT EXISTS 'uniform_additional'`);
      await queryRunner.query(`ALTER TYPE users_role_enum ADD VALUE IF NOT EXISTS 'uniform_exchange'`);
      await queryRunner.query(`ALTER TYPE users_role_enum ADD VALUE IF NOT EXISTS 'uniform_stock'`);
    }

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "uniform_students" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "admission_number" character varying NOT NULL,
        "phone_no" character varying,
        "name" character varying,
        "grade" character varying,
        "section" character varying,
        "previous_grade" character varying,
        "previous_section" character varying,
        "study_fees_paid" boolean NOT NULL DEFAULT false,
        "books_uniforms_paid" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_uniform_students_admission_number" UNIQUE ("admission_number"),
        CONSTRAINT "PK_uniform_students" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "uniform_stock" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "grade" character varying NOT NULL,
        "bookset_packed" integer NOT NULL DEFAULT 0,
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_uniform_stock_grade" UNIQUE ("grade"),
        CONSTRAINT "PK_uniform_stock" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "uniform_distributions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "student_id" uuid NOT NULL,
        "admission_number" character varying NOT NULL,
        "student_name" character varying,
        "grade" character varying,
        "entered_by_user_id" uuid NOT NULL,
        "entered_by_name" character varying,
        "date" date NOT NULL,
        "bookset_collected" boolean NOT NULL DEFAULT false,
        "grey_tshirt_size" character varying,
        "grey_bottom_size" character varying,
        "house_tshirt_size" character varying,
        "house_bottom_size" character varying,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_uniform_distributions" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "uniform_additionals" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "student_id" uuid NOT NULL,
        "admission_number" character varying NOT NULL,
        "student_name" character varying,
        "grade" character varying,
        "entered_by_user_id" uuid NOT NULL,
        "entered_by_name" character varying,
        "date" date NOT NULL,
        "original_grey_tshirt_size" character varying,
        "original_grey_bottom_size" character varying,
        "original_house_tshirt_size" character varying,
        "original_house_bottom_size" character varying,
        "additional_grey_tshirt_size" character varying,
        "additional_grey_bottom_size" character varying,
        "additional_house_tshirt_size" character varying,
        "additional_house_bottom_size" character varying,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_uniform_additionals" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "uniform_exchanges" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "student_id" uuid NOT NULL,
        "admission_number" character varying NOT NULL,
        "student_name" character varying,
        "grade" character varying,
        "entered_by_user_id" uuid NOT NULL,
        "entered_by_name" character varying,
        "date" date NOT NULL,
        "original_grey_tshirt_size" character varying,
        "original_grey_bottom_size" character varying,
        "original_house_tshirt_size" character varying,
        "original_house_bottom_size" character varying,
        "new_grey_tshirt_size" character varying,
        "new_grey_bottom_size" character varying,
        "new_house_tshirt_size" character varying,
        "new_house_bottom_size" character varying,
        "exchange_given" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_uniform_exchanges" PRIMARY KEY ("id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "uniform_exchanges"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "uniform_additionals"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "uniform_distributions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "uniform_stock"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "uniform_students"`);
    // PostgreSQL does not allow removing enum values — the 4 new roles remain in
    // the type but no code assigns them if this migration is rolled back.
  }
}
