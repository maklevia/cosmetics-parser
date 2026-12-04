import { MigrationInterface, QueryRunner } from "typeorm";

export class StoreRecordProvenance1796404162132 implements MigrationInterface {
    name = 'StoreRecordProvenance1796404162132'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."UQ_store_record_store_variant"`);
        await queryRunner.query(`CREATE TYPE "public"."store_record_origin_enum" AS ENUM('parser', 'user_edit')`);
        await queryRunner.query(`ALTER TABLE "Store_Records" ADD "origin" "public"."store_record_origin_enum" NOT NULL DEFAULT 'parser'`);
        await queryRunner.query(`ALTER TABLE "Store_Records" ADD "origin_id" integer`);
        await queryRunner.query(`ALTER TABLE "Store_Records" ADD "replaces_store_record_id" integer`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_store_record_store_variant_parser" ON "Store_Records" ("store_name", "variant_id") WHERE ("variant_id" IS NOT NULL AND "origin" = 'parser')`);
        await queryRunner.query(`ALTER TABLE "Store_Records" ADD CONSTRAINT "FK_store_record_origin_user" FOREIGN KEY ("origin_id") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "Store_Records" ADD CONSTRAINT "FK_store_record_replaces" FOREIGN KEY ("replaces_store_record_id") REFERENCES "Store_Records"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`DROP TABLE "Store_Records_Overrides"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "Store_Records_Overrides" ("id" SERIAL NOT NULL, "latest_price" integer, "in_stock" boolean NOT NULL DEFAULT false, "hidden" boolean NOT NULL DEFAULT false, "custom_url" character varying(500), "parsed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE DEFAULT now(), "user_id" integer, "store_record_id" integer, CONSTRAINT "UQ_31ce4ccecdd2ad5c1bd00f4f4f4" UNIQUE ("user_id", "store_record_id"), CONSTRAINT "PK_0102423a98da4a461d0153c8e37" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ADD CONSTRAINT "FK_0b4c552f85cd7255a9bea073b6b" FOREIGN KEY ("user_id") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "Store_Records_Overrides" ADD CONSTRAINT "FK_a283d7fb0a2528f87280c9329fd" FOREIGN KEY ("store_record_id") REFERENCES "Store_Records"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`DROP INDEX "public"."UQ_store_record_store_variant_parser"`);
        await queryRunner.query(`ALTER TABLE "Store_Records" DROP CONSTRAINT "FK_store_record_replaces"`);
        await queryRunner.query(`ALTER TABLE "Store_Records" DROP CONSTRAINT "FK_store_record_origin_user"`);
        await queryRunner.query(`ALTER TABLE "Store_Records" DROP COLUMN "replaces_store_record_id"`);
        await queryRunner.query(`ALTER TABLE "Store_Records" DROP COLUMN "origin_id"`);
        await queryRunner.query(`ALTER TABLE "Store_Records" DROP COLUMN "origin"`);
        await queryRunner.query(`DROP TYPE "public"."store_record_origin_enum"`);
        await queryRunner.query(`CREATE UNIQUE INDEX "UQ_store_record_store_variant" ON "Store_Records" USING btree ("store_name", "variant_id") WHERE (variant_id IS NOT NULL)`);
    }

}
