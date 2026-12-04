import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { AuthOutput } from '../../application/use-cases/auth-output';
import { RegisterInput } from '../../application/use-cases/register.use-case';
import { SignInInput } from '../../application/use-cases/sign-in.use-case';
import { parseLoginRequest, parseRegisterRequest } from '../dto/auth.dto';
import { REGISTER_USE_CASE, SIGN_IN_USE_CASE } from '../tokens';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(REGISTER_USE_CASE)
    private readonly registerUseCase: IUseCase<RegisterInput, AuthOutput>,
    @Inject(SIGN_IN_USE_CASE)
    private readonly signInUseCase: IUseCase<SignInInput, AuthOutput>,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  public async register(@Body() body: unknown): Promise<AuthOutput> {
    const input = parseRegisterRequest(body);
    return this.registerUseCase.execute(input);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  public async login(@Body() body: unknown): Promise<AuthOutput> {
    const input = parseLoginRequest(body);
    return this.signInUseCase.execute(input);
  }
}
