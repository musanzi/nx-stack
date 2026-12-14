import { MigrationInterface, QueryRunner } from "typeorm";

export class AuthIdentitiesAndEmailVerification1797244988433 implements MigrationInterface {
    name = 'AuthIdentitiesAndEmailVerification1797244988433'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "user_identity" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "provider" character varying(50) NOT NULL, "subject" character varying(255) NOT NULL, "userId" uuid NOT NULL, CONSTRAINT "PK_87b5856b206b5b77e6e2fa29508" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_04119a35391317c052ae392283" ON "user_identity"  ("provider", "subject") `);
        await queryRunner.query(`ALTER TABLE "user" ADD "emailVerified" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "user" ADD "pendingEmail" character varying(320)`);
        await queryRunner.query(`UPDATE "user" SET "emailVerified" = true`);
        await queryRunner.query(`ALTER TABLE "user_identity" ADD CONSTRAINT "FK_6d46a525c55104a04b24cb66391" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user_identity" DROP CONSTRAINT "FK_6d46a525c55104a04b24cb66391"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "pendingEmail"`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "emailVerified"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_04119a35391317c052ae392283"`);
        await queryRunner.query(`DROP TABLE "user_identity"`);
    }

}
