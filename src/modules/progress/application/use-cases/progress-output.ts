import { PlayerProgress } from '../../domain';

export interface LevelProgressItemOutput {
  readonly levelId: string;
  readonly stats: Readonly<Record<string, number>>;
  readonly achievedAt: string;
}

export interface EndlessGameProgressOutput {
  readonly gameId: string;
  readonly progressMode: 'ENDLESS';
  readonly stats: Readonly<Record<string, number>> | null;
  readonly achievedAt: string | null;
}

export interface LevelBasedGameProgressOutput {
  readonly gameId: string;
  readonly progressMode: 'LEVELS';
  readonly levels: readonly LevelProgressItemOutput[];
}

export type GameProgressOutput = EndlessGameProgressOutput | LevelBasedGameProgressOutput;

export function toGameProgressOutput(progress: PlayerProgress): GameProgressOutput {
  if (progress.mode.isEndless()) {
    const result = progress.endlessResult;
    return {
      gameId: progress.gameId.value,
      progressMode: 'ENDLESS',
      stats: result ? result.stats.toPlainObject() : null,
      achievedAt: result ? result.achievedAt.toIsoString() : null,
    };
  }

  const levels: LevelProgressItemOutput[] = [];
  for (const levelResult of progress.levelResults.values()) {
    levels.push({
      levelId: levelResult.levelId.value,
      stats: levelResult.stats.toPlainObject(),
      achievedAt: levelResult.achievedAt.toIsoString(),
    });
  }

  return {
    gameId: progress.gameId.value,
    progressMode: 'LEVELS',
    levels,
  };
}
