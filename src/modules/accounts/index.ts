// The module's public entry: input ports, their types and the guard. The Nest
// module and its tokens leave through ./frameworks/index.ts.
export {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from './interface-adapters/guards/jwt-auth.guard';
export { type AuthOutput, type AuthUserSummary } from './application/use-cases/auth-output';
export type {
  FindUsernamesInput,
  FindUsernamesOutput,
  IFindUsernamesUseCase,
} from './application/ports/input/find-usernames.port';
export type { IRegisterUseCase, RegisterInput } from './application/ports/input/register.port';
export type { ISignInUseCase, SignInInput } from './application/ports/input/sign-in.port';
export { type TokenVerifier, type VerifiedTokenPayload } from './application/ports/token-issuer';
