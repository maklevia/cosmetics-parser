import { MigrationInterface, QueryRunner } from "typeorm";

export class UserAddedStoreRecords1796215932552 implements MigrationInterface {
    name = 'UserAddedStoreRecords1796215932552'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ALTER COLUMN "store_record_id" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ADD "store_name" "public"."store_name_enum"`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ADD "product_id" integer`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ADD CONSTRAINT "FK_6a32eeb6ad912973ac890f5c1a0" FOREIGN KEY ("product_id") REFERENCES "Products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" DROP CONSTRAINT "FK_6a32eeb6ad912973ac890f5c1a0"`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" DROP COLUMN "product_id"`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" DROP COLUMN "store_name"`);
        await queryRunner.query(`DELETE FROM "Store_Records_Overrides" WHERE "store_record_id" IS NULL`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ALTER COLUMN "store_record_id" SET NOT NULL`);
    }

}
