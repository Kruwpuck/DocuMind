import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { QaService } from './qa.service';

@Controller('qa')
@UseGuards(JwtAuthGuard)
export class QaController {
  constructor(private svc: QaService) {}

  @Post('ask')
  ask(
    @Req() req: any,
    @Body() b: { documentId: string; question: string },
  ) {
    return this.svc.ask(req.user.userId, b.documentId, b.question);
  }

  @Get('history')
  history(@Req() req: any) {
    return this.svc.history(req.user.userId);
  }
}
