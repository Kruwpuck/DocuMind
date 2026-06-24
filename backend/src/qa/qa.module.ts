import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { QaService } from './qa.service';
import { QaController } from './qa.controller';

@Module({
  imports: [DocumentsModule],
  providers: [QaService],
  controllers: [QaController],
})
export class QaModule {}
