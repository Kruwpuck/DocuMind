import { S3Client } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';

const region = process.env.AWS_REGION || 'ap-southeast-1';

export const s3 = new S3Client({ region });
export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region }));
// Bedrock may be in a different region than the main app
export const bedrock = new BedrockRuntimeClient({
  region: process.env.BEDROCK_REGION || region,
});
