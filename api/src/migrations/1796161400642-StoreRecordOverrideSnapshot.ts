import { MigrationInterface, QueryRunner } from "typeorm";

export class StoreRecordOverrideSnapshot1796161400642 implements MigrationInterface {
    name = 'StoreRecordOverrideSnapshot1796161400642'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ADD "product_store_name" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ADD "image" text`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ADD "variant_id" character varying(255)`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ADD "options" jsonb`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "Channel_Tokens" ALTER COLUMN "expires_at" SET DEFAULT (CURRENT_TIMESTAMP + '00:15:00')`);
        await queryRunner.query(`ALTER TABLE "Channel_Tokens" ALTER COLUMN "uuid" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "Channel_Tokens" ALTER COLUMN "uuid" SET DEFAULT uuid_generate_v4()`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" DROP COLUMN "options"`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" DROP COLUMN "variant_id"`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" DROP COLUMN "image"`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" DROP COLUMN "product_store_name"`);
        await queryRunner.query(`CREATE INDEX "IDX_store_record_link" ON "Store_Records" USING btree ("link") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_store_record_store_variant" ON "Store_Records" USING btree ("store_name", "variant_id") WHERE (variant_id IS NOT NULL)`);
    }

}
