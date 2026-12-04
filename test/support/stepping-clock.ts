import { Clock } from '../../src/shared/application/ports/clock';

export class SteppingClock implements Clock {
  private currentMs: number;
  private readonly stepMs: number;

  constructor(isoTimestamp: string, stepMs: number) {
    this.currentMs = new Date(isoTimestamp).getTime();
    this.stepMs = stepMs;
  }

  public now(): Date {
    const instant = new Date(this.currentMs);
    this.currentMs += this.stepMs;
    return instant;
  }
}
