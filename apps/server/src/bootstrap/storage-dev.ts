import { CreateBucketCommand, HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { config } from '../platform/config.js';
const env = config();
if (env.NODE_ENV !== 'development' || env.S3_ENDPOINT !== 'http://127.0.0.1:59000' || !env.S3_ACCESS_KEY || !env.S3_SECRET_KEY) {
  throw new Error('This script provisions only the local development bucket');
}
const client = new S3Client({ endpoint: env.S3_ENDPOINT, region: env.S3_REGION, forcePathStyle: true,
  credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY } });
try {
  try {
    await client.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
  } catch (error) {
    if (!(error instanceof Error && ['NotFound', 'NoSuchBucket'].includes(error.name))) throw error;
    await client.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
  }
  console.log('Local bucket ready.');
} finally {
  client.destroy();
}
