import { Injectable } from '@nestjs/common';
import { InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { bedrock, ddb } from '../aws/aws';
import { DocumentsService } from '../documents/documents.service';

@Injectable()
export class QaService {
  constructor(private docs: DocumentsService) {}

  async ask(userId: string, documentId: string, question: string) {
    const context = await this.docs.getText(userId, documentId);

    const prompt =
      `Kamu asisten yang menjawab HANYA berdasarkan dokumen berikut. ` +
      `Jika tidak ada di dokumen, katakan tidak tahu.\n\n` +
      `=== DOKUMEN ===\n${context}\n=== PERTANYAAN ===\n${question}`;

    const body = {
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: 600,
      messages: [{ role: 'user', content: prompt }],
    };

    const res = await bedrock.send(
      new InvokeModelCommand({
        modelId: process.env.BEDROCK_MODEL_ID,
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify(body),
      }),
    );

    const parsed = JSON.parse(Buffer.from(res.body).toString('utf-8'));
    const answer = parsed.content?.[0]?.text ?? '(tidak ada jawaban)';

    const now = new Date().toISOString();
    await ddb.send(
      new PutCommand({
        TableName: process.env.DDB_TABLE,
        Item: {
          pk: `USER#${userId}`,
          sk: `QA#${now}`,
          documentId,
          question,
          answer,
          createdAt: now,
        },
      }),
    );

    return { answer };
  }

  async history(userId: string) {
    const out = await ddb.send(
      new QueryCommand({
        TableName: process.env.DDB_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': `USER#${userId}` },
        ScanIndexForward: false,
        Limit: 50,
      }),
    );
    return out.Items ?? [];
  }
}
