import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { AuthenticatedActor } from '../../../../shared/application/decorators/authorizing-use-case.decorator';
import { UnauthorizedError } from '../../../../shared/application/decorators/use-case-errors';
import { TokenVerifier } from '../../application/ports/token-issuer';
import { TOKEN_VERIFIER } from '../tokens';

const BEARER_HEADER_PATTERN = /^Bearer\s+(\S+)$/i;

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedActor;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(TOKEN_VERIFIER) private readonly tokenVerifier: TokenVerifier) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const rawHeader = request.headers.authorization;

    if (typeof rawHeader !== 'string') {
      throw new UnauthorizedError('Authentication required');
    }

    const match = BEARER_HEADER_PATTERN.exec(rawHeader.trim());
    if (!match || !match[1]) {
      throw new UnauthorizedError('Authentication required');
    }

    const payload = await this.tokenVerifier.verify(match[1]);
    request.user = {
      userId: payload.userId,
      role: payload.role,
    };

    return true;
  }
}
