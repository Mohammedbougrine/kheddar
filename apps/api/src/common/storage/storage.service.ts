import { Global, Injectable, Module } from '@nestjs/common';
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface ObjectInfo { contentType?: string; size?: number }

/**
 * Stockage privé des pièces (S3 ou compatible : MinIO en dev). Accès uniquement par liens signés courts.
 * Le chiffrement au repos se configure sur le bucket (chiffrement par défaut), pas par requête.
 */
@Injectable()
export class StorageService {
  readonly bucket = process.env.S3_BUCKET ?? 'kheddar-documents';
  private readonly s3 = new S3Client({
    region: process.env.S3_REGION ?? 'us-east-1',
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY ?? 'kheddar',
      secretAccessKey: process.env.S3_SECRET_KEY ?? 'kheddar-secret',
    },
  });

  uploadUrl(key: string, contentType: string, size: number): Promise<string> {
    return getSignedUrl(
      this.s3,
      new PutObjectCommand({ Bucket: this.bucket, Key: key, ContentType: contentType, ContentLength: size }),
      { expiresIn: 300 },
    );
  }

  downloadUrl(key: string): Promise<string> {
    return getSignedUrl(this.s3, new GetObjectCommand({ Bucket: this.bucket, Key: key }), { expiresIn: 120 });
  }

  async head(key: string): Promise<ObjectInfo | null> {
    try {
      const r = await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return { contentType: r.ContentType, size: r.ContentLength };
    } catch {
      return null;
    }
  }
}

@Global()
@Module({ providers: [StorageService], exports: [StorageService] })
export class StorageModule {}
