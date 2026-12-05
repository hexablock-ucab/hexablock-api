import { ValidationError } from './validation-error';

export type ProgressModeValue = 'ENDLESS' | 'LEVELS';

export class ProgressMode {
  public static readonly ENDLESS = new ProgressMode('ENDLESS');
  public static readonly LEVELS = new ProgressMode('LEVELS');

  private readonly rawValue: ProgressModeValue;

  private constructor(value: ProgressModeValue) {
    this.rawValue = value;
  }

  public static create(value: string, field = 'progressMode'): ProgressMode {
    if (value === 'ENDLESS') {
      return ProgressMode.ENDLESS;
    }

    if (value === 'LEVELS') {
      return ProgressMode.LEVELS;
    }

    throw new ValidationError('Invalid progressMode', [
      {
        field,
        issue: 'Must be either ENDLESS or LEVELS',
      },
    ]);
  }

  public static restore(value: string): ProgressMode {
    return ProgressMode.create(value);
  }

  public get value(): ProgressModeValue {
    return this.rawValue;
  }

  public isLevelBased(): boolean {
    return this.rawValue === 'LEVELS';
  }

  public isEndless(): boolean {
    return this.rawValue === 'ENDLESS';
  }

  public equals(other: ProgressMode): boolean {
    return this.rawValue === other.rawValue;
  }

  public toString(): string {
    return this.rawValue;
  }
}
