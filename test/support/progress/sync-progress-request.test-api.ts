import { DomainError } from '../../../src/shared/domain';
import {
  ParsedSyncProgressBody,
  parseSyncProgressRequest,
} from '../../../src/modules/progress/interface-adapters/dto/progress.dto';

export class SyncProgressRequestTestApi {
  private parsed: ParsedSyncProgressBody | undefined;
  private error: unknown;

  public whenParsing(body: unknown): void {
    this.parsed = undefined;
    this.error = undefined;
    try {
      this.parsed = parseSyncProgressRequest(body);
    } catch (error: unknown) {
      this.error = error;
    }
  }

  public thenParsedAs(expected: ParsedSyncProgressBody): void {
    expect(this.error).toBeUndefined();
    expect(this.parsed).toEqual(expected);
  }

  public thenRejectedOn(field: string): void {
    expect(this.error).toBeInstanceOf(DomainError);
    const error = this.error as DomainError;
    expect(error.code()).toBe('VALIDATION_ERROR');
    expect(error.details().map((detail) => detail.field)).toContain(field);
  }
}
