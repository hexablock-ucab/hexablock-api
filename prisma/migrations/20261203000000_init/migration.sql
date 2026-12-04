-- CreateTable
CREATE TABLE "games" (
    "game_id" VARCHAR(32) NOT NULL,
    "name" VARCHAR(64) NOT NULL,
    "progress_mode" VARCHAR(16) NOT NULL,
    "stats_config" JSONB NOT NULL,

    CONSTRAINT "games_pkey" PRIMARY KEY ("game_id"),
    CONSTRAINT "games_game_id_format_check" CHECK ("game_id" ~ '^[a-z][a-z0-9-]{1,31}$'),
    CONSTRAINT "games_progress_mode_check" CHECK ("progress_mode" IN ('ENDLESS', 'LEVELS')),
    CONSTRAINT "games_stats_config_object_check" CHECK (jsonb_typeof("stats_config") = 'object')
);

-- CreateTable
CREATE TABLE "users" (
    "user_id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "username" VARCHAR(30) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" VARCHAR(16) NOT NULL DEFAULT 'PLAYER',
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id"),
    CONSTRAINT "users_email_lower_check" CHECK ("email" = lower("email")),
    CONSTRAINT "users_role_check" CHECK ("role" IN ('PLAYER', 'ADMIN'))
);

-- CreateTable
CREATE TABLE "levels" (
    "level_id" VARCHAR(64) NOT NULL,
    "game_id" VARCHAR(32) NOT NULL,
    "number" INTEGER NOT NULL,
    "version" INTEGER NOT NULL,
    "definition" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "levels_pkey" PRIMARY KEY ("level_id"),
    CONSTRAINT "levels_number_check" CHECK ("number" >= 1),
    CONSTRAINT "levels_version_check" CHECK ("version" >= 1)
);

-- CreateTable
CREATE TABLE "game_progress" (
    "user_id" UUID NOT NULL,
    "game_id" VARCHAR(32) NOT NULL,
    "stats" JSONB NOT NULL,
    "achieved_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "game_progress_pkey" PRIMARY KEY ("user_id","game_id"),
    CONSTRAINT "game_progress_stats_object_check" CHECK (jsonb_typeof("stats") = 'object')
);

-- CreateTable
CREATE TABLE "level_progress" (
    "user_id" UUID NOT NULL,
    "level_id" VARCHAR(64) NOT NULL,
    "stats" JSONB NOT NULL,
    "achieved_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "level_progress_pkey" PRIMARY KEY ("user_id","level_id"),
    CONSTRAINT "level_progress_stats_object_check" CHECK (jsonb_typeof("stats") = 'object')
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex (case-insensitive username uniqueness; expression index outside Prisma schema DSL)
CREATE UNIQUE INDEX "users_username_lower_key" ON "users"(lower("username"));

-- CreateIndex
CREATE INDEX "levels_game_id_updated_at_idx" ON "levels"("game_id", "updated_at");

-- CreateIndex
CREATE INDEX "levels_updated_at_idx" ON "levels"("updated_at");

-- CreateIndex
CREATE UNIQUE INDEX "levels_game_id_number_key" ON "levels"("game_id", "number");

-- CreateIndex (RANK-1 endless leaderboard expression index)
CREATE INDEX "game_progress_ranking_idx" ON "game_progress"(
    "game_id",
    ((("stats"->>'score')::integer)) DESC,
    "achieved_at" ASC,
    "user_id" ASC
);

-- CreateIndex (RANK-1 per-level leaderboard and RANK-3 filter expression index)
CREATE INDEX "level_progress_ranking_idx" ON "level_progress"(
    "level_id",
    ((("stats"->>'stars')::integer)) DESC,
    ((("stats"->>'moves')::integer)) ASC,
    ((("stats"->>'seconds')::integer)) ASC NULLS LAST,
    "achieved_at" ASC,
    "user_id" ASC
);

-- AddForeignKey
ALTER TABLE "levels" ADD CONSTRAINT "levels_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("game_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "game_progress" ADD CONSTRAINT "game_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "game_progress" ADD CONSTRAINT "game_progress_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("game_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "level_progress" ADD CONSTRAINT "level_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "level_progress" ADD CONSTRAINT "level_progress_level_id_fkey" FOREIGN KEY ("level_id") REFERENCES "levels"("level_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
