import {
  Controller,
  Get,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DocumentsService } from './documents.service';

@Controller('documents')
@UseGuards(JwtAuthGuard)
export class DocumentsController {
  constructor(private svc: DocumentsService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  upload(@Req() req: any, @UploadedFile() file: Express.Multer.File) {
    return this.svc.upload(req.user.userId, file);
  }

  @Get()
  list(@Req() req: any) {
    return this.svc.list(req.user.userId);
  }
}
