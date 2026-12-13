import { Body, Controller, HttpCode, HttpStatus, Inject, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthOutput } from '../../application/use-cases/auth-output';
import { IRegisterUseCase } from '../../application/ports/input/register.port';
import { ISignInUseCase } from '../../application/ports/input/sign-in.port';
import { parseLoginRequest, parseRegisterRequest } from '../dto/auth.dto';
import { REGISTER_USE_CASE, SIGN_IN_USE_CASE } from '../tokens';

@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(
    @Inject(REGISTER_USE_CASE)
    private readonly registerUseCase: IRegisterUseCase,
    @Inject(SIGN_IN_USE_CASE)
    private readonly signInUseCase: ISignInUseCase,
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
