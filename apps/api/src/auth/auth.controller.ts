import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  type AppRequest,
  BeforePasswordChange,
  CurrentUser,
  Needs,
  Public,
  type SignedInUser,
} from './access';
import { AuthService } from './auth.service';
import { ChangePasswordDto, SignInDto } from './dto/auth.dto';
import {
  clearSessionCookie,
  type CookieResponse,
  readSessionCookie,
  setSessionCookie,
} from './session-cookie';

@ApiTags('auth')
@Controller('auth')
@Needs('VIEWER')
@BeforePasswordChange()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Signs in and sets the session cookie. */
  @Public()
  @Post('login')
  @HttpCode(200)
  async signIn(
    @Body() { email, password }: SignInDto,
    @Req() { headers }: AppRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ) {
    const token = await this.auth.signIn(email, password);
    // Someone else may have been signed in on this device: their session ends here.
    await this.auth.signOut(readSessionCookie(headers.cookie));
    setSessionCookie(response, headers, token);
    return { ok: true };
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  async signOut(
    @Req() { headers }: AppRequest,
    @Res({ passthrough: true }) response: CookieResponse,
  ) {
    await this.auth.signOut(readSessionCookie(headers.cookie));
    clearSessionCookie(response, headers);
    return { ok: true };
  }

  @Get('me')
  me(@CurrentUser() user: SignedInUser) {
    return user;
  }

  @Post('password')
  @HttpCode(200)
  async changePassword(
    @CurrentUser() user: SignedInUser,
    @Body() { currentPassword, newPassword }: ChangePasswordDto,
    @Req() { headers }: AppRequest,
  ) {
    await this.auth.changePassword(
      user,
      currentPassword,
      newPassword,
      readSessionCookie(headers.cookie),
    );
    return { ok: true };
  }
}
