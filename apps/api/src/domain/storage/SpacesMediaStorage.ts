import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Readable } from "node:stream";
import type { BeginUploadResult, MediaObjectRef, MediaStorage, WriteChunkResult } from "./MediaStorage.ts";

export interface SpacesMediaConfig {
  key: string;
  secret: string;
  endpoint: string;
  region: string;
  bucket: string;
  /** Prefix inside the bucket, e.g. `quiz/uploads` or `scope-checklist/uploads`. */
  rootPath: string;
  /** Signed GET URL lifetime in minutes. */
  expirationMinutes: number;
}

/** DigitalOcean Spaces via the S3 API — multipart chunked uploads for large videos. */
export class SpacesMediaStorage implements MediaStorage {
  /** S3 requires every part except the last to be at least 5 MiB. */
  readonly minChunkBytes = 5 * 1024 * 1024;

  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly rootPath: string;
  private readonly expirationSeconds: number;

  constructor(config: SpacesMediaConfig) {
    const endpoint = config.endpoint.replace(/\/+$/, "");
    this.client = new S3Client({
      region: config.region,
      endpoint,
      forcePathStyle: false,
      credentials: {
        accessKeyId: config.key,
        secretAccessKey: config.secret,
      },
    });
    this.bucket = config.bucket;
    this.rootPath = config.rootPath.replace(/^\/+|\/+$/g, "");
    this.expirationSeconds = Math.max(60, Math.floor(config.expirationMinutes * 60));
  }

  async ensureReady(): Promise<void> {
    /* Spaces is remote — nothing to create locally. */
  }

  objectKey(ref: MediaObjectRef): string {
    const leaf = `scope-checklist/${ref.projectId}/${ref.taskId}/${ref.fileUuid}`;
    return this.rootPath ? `${this.rootPath}/${leaf}` : leaf;
  }

  async beginUpload(input: { sessionUuid: string; contentType: string; objectKey: string }): Promise<BeginUploadResult> {
    const result = await this.client.send(
      new CreateMultipartUploadCommand({
        Bucket: this.bucket,
        Key: input.objectKey,
        ContentType: input.contentType,
        ACL: "private",
      }),
    );
    if (!result.UploadId) throw new Error("Spaces did not return a multipart upload id.");
    return { handle: result.UploadId, objectKey: input.objectKey };
  }

  async writeChunk(input: { handle: string; sessionUuid: string; objectKey: string; index: number; data: Buffer }): Promise<WriteChunkResult> {
    const result = await this.client.send(
      new UploadPartCommand({
        Bucket: this.bucket,
        Key: input.objectKey,
        UploadId: input.handle,
        PartNumber: input.index + 1,
        Body: input.data,
        ContentLength: input.data.length,
      }),
    );
    if (!result.ETag) throw new Error(`Spaces did not return an ETag for part ${input.index + 1}.`);
    return { etag: result.ETag };
  }

  async completeUpload(input: {
    handle: string;
    sessionUuid: string;
    objectKey: string;
    chunkCount: number;
    etags: Array<string | null>;
  }): Promise<void> {
    const parts = [];
    for (let i = 0; i < input.chunkCount; i += 1) {
      const etag = input.etags[i];
      if (!etag) throw new Error(`Missing ETag for part ${i + 1}.`);
      parts.push({ ETag: etag, PartNumber: i + 1 });
    }
    await this.client.send(
      new CompleteMultipartUploadCommand({
        Bucket: this.bucket,
        Key: input.objectKey,
        UploadId: input.handle,
        MultipartUpload: { Parts: parts },
      }),
    );
  }

  async abortUpload(input: { handle: string; sessionUuid: string; objectKey: string }): Promise<void> {
    if (!input.handle || input.handle === input.sessionUuid) return;
    await this.client
      .send(
        new AbortMultipartUploadCommand({
          Bucket: this.bucket,
          Key: input.objectKey,
          UploadId: input.handle,
        }),
      )
      .catch(() => undefined);
  }

  async open(objectKey: string): Promise<{ stream: Readable; size: number }> {
    const result = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }),
    );
    if (!result.Body) throw new Error("Spaces returned an empty object body.");
    const stream = result.Body as Readable;
    const size = Number(result.ContentLength ?? 0);
    return { stream, size };
  }

  async signedGetUrl(objectKey: string): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }),
      { expiresIn: this.expirationSeconds },
    );
  }

  async removeFile(objectKey: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
      }),
    );
  }
}
