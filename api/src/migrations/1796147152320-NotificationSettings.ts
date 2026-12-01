import { MigrationInterface, QueryRunner } from "typeorm";

export class NotificationSettings1796147152320 implements MigrationInterface {
    name = 'NotificationSettings1796147152320'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."Back_In_Stock_Queue_status_enum" AS ENUM('pending', 'processed')`);
        await queryRunner.query(`CREATE TABLE "Back_In_Stock_Queue" ("id" SERIAL NOT NULL, "status" "public"."Back_In_Stock_Queue_status_enum" NOT NULL DEFAULT 'pending', "batch_id" character varying(16), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "store_record_id" integer, "product_id" integer, CONSTRAINT "PK_763cc74e4c956c88778838a2fc7" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "Collections" ADD "notify_back_in_stock" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`ALTER TABLE "Users" ADD "notify_price_drop" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`ALTER TABLE "Users" ADD "notify_back_in_stock" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`ALTER TABLE "Back_In_Stock_Queue" ADD CONSTRAINT "FK_0e723965333e570ef544b50ba2e" FOREIGN KEY ("store_record_id") REFERENCES "Store_Records"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "Back_In_Stock_Queue" ADD CONSTRAINT "FK_256fa6c8adc0015503bbcaf0457" FOREIGN KEY ("product_id") REFERENCES "Products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "Back_In_Stock_Queue" DROP CONSTRAINT "FK_256fa6c8adc0015503bbcaf0457"`);
        await queryRunner.query(`ALTER TABLE "Back_In_Stock_Queue" DROP CONSTRAINT "FK_0e723965333e570ef544b50ba2e"`);
        await queryRunner.query(`ALTER TABLE "Users" DROP COLUMN "notify_back_in_stock"`);
        await queryRunner.query(`ALTER TABLE "Users" DROP COLUMN "notify_price_drop"`);
        await queryRunner.query(`ALTER TABLE "Collections" DROP COLUMN "notify_back_in_stock"`);
        await queryRunner.query(`DROP TABLE "Back_In_Stock_Queue"`);
        await queryRunner.query(`DROP TYPE "public"."Back_In_Stock_Queue_status_enum"`);
    }

}
