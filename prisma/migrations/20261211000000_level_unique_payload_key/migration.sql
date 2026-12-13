-- API-08: two levels of one variant cannot share a unique payload key (the Hexa Sort seed).
-- The level validator of each variant computes the key; the database enforces it.

-- AlterTable
ALTER TABLE "levels" ADD COLUMN "unique_payload_key" VARCHAR(64);

-- Backfill the levels stored before the column existed. The format must stay the one
-- HexaSortLevelValidator.uniquePayloadKey returns: "seed:<seed>".
UPDATE "levels"
SET "unique_payload_key" = 'seed:' || ("definition" -> 'payload' -> 'tray' ->> 'seed')
WHERE "game_id" = 'hexa-sort';

-- CreateIndex (partial unique index outside the Prisma schema DSL; a variant without a key has none)
CREATE UNIQUE INDEX "levels_game_id_unique_payload_key_key" ON "levels"("game_id", "unique_payload_key")
WHERE "unique_payload_key" IS NOT NULL;
