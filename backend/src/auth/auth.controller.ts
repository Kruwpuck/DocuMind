import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthDto } from './dto';

@Controller('auth')
export class AuthController {
  constructor(private svc: AuthService) {}

  @Post('register')
  register(@Body() dto: AuthDto) {
    return this.svc.register(dto);
  }

  @Post('login')
  login(@Body() dto: AuthDto) {
    return this.svc.login(dto);
  }
}
