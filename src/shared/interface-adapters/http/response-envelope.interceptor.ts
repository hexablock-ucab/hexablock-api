import { CallHandler, ExecutionContext, Inject, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { Clock } from '../../application/ports/clock';
import { CLOCK } from '../tokens';

export interface PaginationMeta {
  readonly limit: number;
  readonly offset: number;
  readonly total: number;
}

export interface ResponseMeta {
  readonly timestamp: string;
}

export interface PaginatedResponseMeta extends ResponseMeta {
  readonly pagination: PaginationMeta;
}

export class PaginatedResponse<T> {
  constructor(
    private readonly items: T,
    private readonly paginationMeta: PaginationMeta,
  ) {}

  public data(): T {
    return this.items;
  }

  public pagination(): PaginationMeta {
    return this.paginationMeta;
  }
}

export interface SuccessEnvelope<T> {
  readonly success: true;
  readonly data: T;
  readonly meta: ResponseMeta | PaginatedResponseMeta;
}

@Injectable()
export class ResponseEnvelopeInterceptor<T> implements NestInterceptor<
  T | PaginatedResponse<T>,
  SuccessEnvelope<T>
> {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  public intercept(
    _context: ExecutionContext,
    next: CallHandler<T | PaginatedResponse<T>>,
  ): Observable<SuccessEnvelope<T>> {
    return next.handle().pipe(
      map((payload) => {
        const timestamp = this.clock.now().toISOString();
        if (payload instanceof PaginatedResponse) {
          return {
            success: true as const,
            data: payload.data(),
            meta: {
              timestamp,
              pagination: payload.pagination(),
            },
          };
        }

        return {
          success: true as const,
          data: payload,
          meta: {
            timestamp,
          },
        };
      }),
    );
  }
}
