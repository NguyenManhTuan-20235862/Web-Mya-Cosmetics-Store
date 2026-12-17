import { S3Client, DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import type { Config } from './config.js';

export class Storage {
  private readonly client: S3Client;
  constructor(private readonly env: Config) {
    this.client = new S3Client({
      region: env.S3_REGION,
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
      ...(env.S3_ACCESS_KEY && env.S3_SECRET_KEY
        ? { credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY } } : {}),
    });
  }

  async putPdf(key: string, bytes: Buffer) {
    await this.client.send(new PutObjectCommand({
      Bucket: this.env.S3_BUCKET, Key: key, Body: bytes, ContentType: 'application/pdf',
    }), { abortSignal: AbortSignal.timeout(15_000) });
  }

  async getPdf(key: string) {
    return this.client.send(new GetObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }),
      { abortSignal: AbortSignal.timeout(15_000) });
  }

  async putImage(key: string, bytes: Buffer, type: string) {
    await this.client.send(new PutObjectCommand({
      Bucket: this.env.S3_BUCKET, Key: key, Body: bytes, ContentType: type,
    }), { abortSignal: AbortSignal.timeout(15_000) });
  }

  async getImage(key: string) {
    return this.client.send(new GetObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }),
      { abortSignal: AbortSignal.timeout(15_000) });
  }

  async removeImage(key: string) {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }),
      { abortSignal: AbortSignal.timeout(15_000) });
  }

  destroy() { this.client.destroy(); }
}
