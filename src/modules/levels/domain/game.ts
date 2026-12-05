import { GameId, ProgressMode, VariantStatsConfig } from '../../../shared/domain';
import { GameName } from './game-name';

export interface GameProps {
  readonly gameId: GameId;
  readonly name: GameName;
  readonly mode: ProgressMode;
  readonly statsConfig: VariantStatsConfig;
}

export class Game {
  private readonly gameIdValue: GameId;
  private readonly nameValue: GameName;
  private readonly modeValue: ProgressMode;
  private readonly statsConfigValue: VariantStatsConfig;

  private constructor(props: GameProps) {
    this.gameIdValue = props.gameId;
    this.nameValue = props.name;
    this.modeValue = props.mode;
    this.statsConfigValue = props.statsConfig;
  }

  public static restore(props: GameProps): Game {
    return new Game(props);
  }

  public get gameId(): GameId {
    return this.gameIdValue;
  }

  public get name(): GameName {
    return this.nameValue;
  }

  public get mode(): ProgressMode {
    return this.modeValue;
  }

  public get statsConfig(): VariantStatsConfig {
    return this.statsConfigValue;
  }

  public hasLevels(): boolean {
    return this.modeValue.isLevelBased();
  }

  public equals(other: Game): boolean {
    return this.gameIdValue.equals(other.gameIdValue);
  }
}
