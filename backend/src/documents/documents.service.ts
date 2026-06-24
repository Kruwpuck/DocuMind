import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import { s3 } from '../aws/aws';
import { DocumentEntity } from './document.entity';

@Injectable()
export class DocumentsService {
  constructor(
    @InjectRepository(DocumentEntity)
    private repo: Repository<DocumentEntity>,
  ) {}

  async upload(userId: string, file: Express.Multer.File) {
    const s3Key = `${userId}/${randomUUID()}-${file.originalname}`;
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: s3Key,
        Body: file.buffer,
        ContentType: file.mimetype,
      }),
    );
    return this.repo.save(
      this.repo.create({
        userId,
        filename: file.originalname,
        s3Key,
        sizeBytes: file.size,
      }),
    );
  }

  list(userId: string) {
    return this.repo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async getText(userId: string, documentId: string): Promise<string> {
    const doc = await this.repo.findOne({ where: { id: documentId, userId } });
    if (!doc) return '';
    const obj = await s3.send(
      new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: doc.s3Key }),
    );
    const buf = Buffer.from(await (obj.Body as any).transformToByteArray());
    if (doc.filename.toLowerCase().endsWith('.pdf')) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const pdfParse = require('pdf-parse') as (buf: Buffer) => Promise<{ text: string }>;
      const parsed = await pdfParse(buf);
      return parsed.text.slice(0, 12000);
    }
    return buf.toString('utf-8').slice(0, 12000);
  }
}
