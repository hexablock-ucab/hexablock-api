import { Clock } from '../../src/shared/application/ports/clock';

export class FixedClock implements Clock {
  private readonly instant: Date;

  constructor(isoTimestamp: string) {
    this.instant = new Date(isoTimestamp);
  }

  public now(): Date {
    return new Date(this.instant.getTime());
  }
}
