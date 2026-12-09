import { GameSeedEntry } from '../../../prisma/seed';
import { VariantStatsConfig } from '../../../src/shared/domain';

export interface TestVariantPlayerSpec {
  readonly userId: string;
  readonly email: string;
  readonly username: string;
}

export class TestVariantMother {
  public static readonly GAME_ID = 'test-variant';
  public static readonly DEFAULT_NOW = '2026-12-09T12:00:00.000Z';

  public static endlessVariant(): GameSeedEntry {
    return {
      gameId: TestVariantMother.GAME_ID,
      name: 'Test Variant',
      progressMode: 'ENDLESS',
      statsConfig: {
        allowedStats: {
          score: { required: true, min: 0 },
        },
        rankingOrder: [{ key: 'score', direction: 'DESC' }],
        mergeTieBreakers: [],
      },
    };
  }

  public static statsConfig(): VariantStatsConfig {
    return VariantStatsConfig.create(TestVariantMother.endlessVariant().statsConfig);
  }

  public static firstPlayer(): TestVariantPlayerSpec {
    return {
      userId: '11111111-1111-4111-8111-111111111111',
      email: 'variant-alpha@example.com',
      username: 'Variant_Alpha',
    };
  }

  public static secondPlayer(): TestVariantPlayerSpec {
    return {
      userId: '22222222-2222-4222-8222-222222222222',
      email: 'variant-beta@example.com',
      username: 'Variant_Beta',
    };
  }
}
