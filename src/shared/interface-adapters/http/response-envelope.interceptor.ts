import { CallHandler, ExecutionContext, Inject, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { Clock } from '../../application/ports/clock';
import { CLOCK } from '../tokens';

export interface ResponseMeta {
  readonly timestamp: string;
}

export interface SuccessEnvelope<T> {
  readonly success: true;
  readonly data: T;
  readonly meta: ResponseMeta;
}

@Injectable()
export class ResponseEnvelopeInterceptor<T> implements NestInterceptor<T, SuccessEnvelope<T>> {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  public intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<SuccessEnvelope<T>> {
    return next.handle().pipe(
      map((data) => ({
        success: true as const,
        data,
        meta: {
          timestamp: this.clock.now().toISOString(),
        },
      })),
    );
  }
}
