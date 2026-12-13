-- Reverts migration.sql. Prisma has no down migrations: run this file by hand, then
-- delete the row of this migration from "_prisma_migrations".
DROP INDEX "levels_game_id_unique_payload_key_key";

ALTER TABLE "levels" DROP COLUMN "unique_payload_key";
