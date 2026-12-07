import type { Readable } from "node:stream";

/** Where a finished attachment object lives (relative key inside the store). */
export interface MediaObjectRef {
  projectId: number;
  taskId: number;
  fileUuid: string;
}

export interface BeginUploadResult {
  /** Opaque handle (local session id or Spaces multipart upload id). */
  handle: string;
  /** Final object key written on complete. */
  objectKey: string;
}

export interface WriteChunkResult {
  /** S3 part ETag when using multipart; null for local disk. */
  etag: string | null;
}

/**
 * Chunked media backend. Local disk for tests/dev without Spaces; DigitalOcean
 * Spaces (S3 API) when configured — multipart upload so large videos never
 * sit fully in API memory.
 */
export interface MediaStorage {
  /** Minimum non-final chunk size (Spaces/S3 requires 5 MiB). */
  readonly minChunkBytes: number;
  ensureReady(): Promise<void>;
  objectKey(ref: MediaObjectRef): string;
  beginUpload(input: { sessionUuid: string; contentType: string; objectKey: string }): Promise<BeginUploadResult>;
  writeChunk(input: { handle: string; sessionUuid: string; objectKey: string; index: number; data: Buffer }): Promise<WriteChunkResult>;
  completeUpload(input: {
    handle: string;
    sessionUuid: string;
    objectKey: string;
    chunkCount: number;
    etags: Array<string | null>;
  }): Promise<void>;
  abortUpload(input: { handle: string; sessionUuid: string; objectKey: string }): Promise<void>;
  open(objectKey: string): Promise<{ stream: Readable; size: number }>;
  /** Temporary GET URL when the backend supports it (Spaces). */
  signedGetUrl?(objectKey: string): Promise<string>;
  removeFile(objectKey: string): Promise<void>;
}
