import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';

const bedrock = new BedrockRuntimeClient({
  region: process.env.BEDROCK_REGION || 'us-east-1',
});

export const handler = async (event) => {
  const { context = '', question = '' } = JSON.parse(event.body || '{}');

  const prompt =
    `Kamu asisten yang menjawab HANYA berdasarkan dokumen berikut. ` +
    `Jika tidak ada di dokumen, katakan tidak tahu.\n\n` +
    `=== DOKUMEN ===\n${context}\n=== PERTANYAAN ===\n${question}`;

  const body = {
    anthropic_version: 'bedrock-2023-05-31',
    max_tokens: 600,
    messages: [{ role: 'user', content: prompt }],
  };

  const res = await bedrock.send(new InvokeModelCommand({
    modelId: process.env.BEDROCK_MODEL_ID || 'anthropic.claude-3-haiku-20240307-v1:0',
    contentType: 'application/json',
    accept: 'application/json',
    body: JSON.stringify(body),
  }));

  const parsed = JSON.parse(Buffer.from(res.body).toString('utf-8'));
  const answer = parsed.content?.[0]?.text ?? '(tidak ada jawaban)';

  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answer }),
  };
};
