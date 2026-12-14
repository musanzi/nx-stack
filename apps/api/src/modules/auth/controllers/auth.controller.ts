import { Body, Controller, Get, HttpCode, HttpStatus, Logger, Patch, Post, Query, Redirect } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, OidcRedirect, OidcService, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiAcceptedResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiFoundResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags
} from '@nestjs/swagger';
import { AbstractController } from '@api/shared/abstracts';
import { IUserResponse, UserResponse } from '../../users/interfaces';
import {
  ForgotPasswordDto,
  ResendEmailVerificationDto,
  ResetPasswordDto,
  SignInDto,
  SignUpDto,
  UpdatePasswordDto,
  UpdateProfileDto,
  VerifyEmailDto
} from '../dto';
import {
  ForgotPassword,
  ResendEmailVerification,
  ResendPendingEmailVerification,
  ResetPassword,
  SignIn,
  SignOut,
  SignUp,
  UpdatePassword,
  UpdateProfile,
  VerifyEmail
} from '../commands';

const GOOGLE_PROVIDER = 'google';
const CREDENTIALS_THROTTLE = { default: { limit: 5, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController extends AbstractController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    commandBus: CommandBus,
    queryBus: QueryBus,
    private readonly oidcService: OidcService,
    private readonly configService: ConfigService
  ) {
    super(commandBus, queryBus);
  }

  @Post('signup')
  @Public()
  @Throttle(CREDENTIALS_THROTTLE)
  @ApiOperation({ summary: 'Register a new user and email a verification link' })
  @ApiCreatedResponse({ type: UserResponse, description: 'User registered' })
  signUp(@Body() dto: SignUpDto): Promise<IUserResponse> {
    return this.commandHandler.execute(new SignUp(dto));
  }

  @Post('signin')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Throttle(CREDENTIALS_THROTTLE)
  @ApiOperation({ summary: 'Sign in with email and password' })
  @ApiBody({ type: SignInDto })
  @ApiOkResponse({ type: UserResponse, description: 'Signed in' })
  @ApiForbiddenResponse({ description: 'Email address not verified yet' })
  signIn(@Body() dto: SignInDto): Promise<IUserResponse> {
    return this.commandHandler.execute(new SignIn(dto));
  }

  @Get('signin/google')
  @Public()
  @Redirect()
  @ApiOperation({ summary: 'Start Google sign in, or link Google to the signed-in account with link=true' })
  @ApiQuery({ name: 'link', required: false, type: Boolean })
  @ApiFoundResponse({ description: 'Redirect to Google' })
  googleSignIn(@Query('link') link?: string): Promise<OidcRedirect> {
    return this.oidcService.start(GOOGLE_PROVIDER, { link: link === 'true' });
  }

  @Get('google/redirect')
  @Public()
  @Redirect()
  @ApiOperation({ summary: 'Google sign in callback' })
  @ApiFoundResponse({ description: 'Redirect to the web application' })
  async googleCallback(@Query() query: Record<string, string>): Promise<Pick<OidcRedirect, 'url'>> {
    try {
      return await this.oidcService.finish(GOOGLE_PROVIDER, query);
    } catch (error) {
      this.logger.warn(`Google sign in refused: ${error instanceof Error ? error.message : String(error)}`);
      return { url: `${this.configService.getOrThrow<string>('FRONTEND_URI')}/auth/sign-in?error=google` };
    }
  }

  @Post('signout')
  @Can.Anyone()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Sign out the current user' })
  @ApiNoContentResponse({ description: 'Signed out' })
  signOut(): Promise<void> {
    return this.commandHandler.execute(new SignOut());
  }

  @Get('me')
  @Can.Anyone()
  @ApiOperation({ summary: 'Get the current user profile' })
  @ApiOkResponse({ type: UserResponse, description: 'Current user profile' })
  profile(@CurrentUser() user: IUserResponse): IUserResponse {
    return user;
  }

  @Patch('me/update')
  @Can.Anyone()
  @ApiOperation({
    summary: 'Update the current user profile; a new email becomes pendingEmail until verified'
  })
  @ApiOkResponse({ type: UserResponse, description: 'Profile updated' })
  updateProfile(@CurrentUser() user: IUserResponse, @Body() dto: UpdateProfileDto): Promise<IUserResponse> {
    return this.commandHandler.execute(new UpdateProfile(user, dto));
  }

  @Patch('password/update')
  @Can.Anyone()
  @Throttle(CREDENTIALS_THROTTLE)
  @ApiOperation({ summary: 'Update the current user password and sign out other sessions' })
  @ApiOkResponse({ type: UserResponse, description: 'Password updated' })
  updatePassword(@CurrentUser() user: IUserResponse, @Body() dto: UpdatePasswordDto): Promise<IUserResponse> {
    return this.commandHandler.execute(new UpdatePassword(user, dto));
  }

  @Post('password/forgot')
  @Public()
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle(CREDENTIALS_THROTTLE)
  @ApiOperation({ summary: 'Request a password reset email' })
  @ApiAcceptedResponse({ description: 'A reset email is sent when the address belongs to an account' })
  forgotPassword(@Body() dto: ForgotPasswordDto): Promise<void> {
    return this.commandHandler.execute(new ForgotPassword(dto));
  }

  @Post('password/reset')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle(CREDENTIALS_THROTTLE)
  @ApiOperation({ summary: 'Reset password with a token and sign out every session' })
  @ApiNoContentResponse({ description: 'Password reset' })
  resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    return this.commandHandler.execute(new ResetPassword(dto));
  }

  @Post('email/verify')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle(CREDENTIALS_THROTTLE)
  @ApiOperation({ summary: 'Verify an email address with the emailed token' })
  @ApiNoContentResponse({ description: 'Email address verified' })
  verifyEmail(@Body() dto: VerifyEmailDto): Promise<void> {
    return this.commandHandler.execute(new VerifyEmail(dto));
  }

  @Post('email/verification/resend')
  @Public()
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle(CREDENTIALS_THROTTLE)
  @ApiOperation({ summary: 'Email a new verification link to an unverified account' })
  @ApiAcceptedResponse({ description: 'A link is sent when the address belongs to an unverified account' })
  resendEmailVerification(@Body() dto: ResendEmailVerificationDto): Promise<void> {
    return this.commandHandler.execute(new ResendEmailVerification(dto));
  }

  @Post('me/email/resend')
  @Can.Anyone()
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle(CREDENTIALS_THROTTLE)
  @ApiOperation({ summary: 'Email a new verification link to the pending email address' })
  @ApiAcceptedResponse({ description: 'Verification link sent' })
  resendPendingEmailVerification(@CurrentUser() user: IUserResponse): Promise<void> {
    return this.commandHandler.execute(new ResendPendingEmailVerification(user));
  }
}
