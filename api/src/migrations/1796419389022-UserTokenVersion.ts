import { MigrationInterface, QueryRunner } from "typeorm";

export class UserTokenVersion1796419389022 implements MigrationInterface {
    name = 'UserTokenVersion1796419389022'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "Users" ADD "token_version" integer NOT NULL DEFAULT 0`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "Users" DROP COLUMN "token_version"`);
    }

}
