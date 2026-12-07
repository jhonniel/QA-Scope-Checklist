import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Readable } from "node:stream";
import type { BeginUploadResult, MediaObjectRef, MediaStorage, WriteChunkResult } from "./MediaStorage.ts";

/**
 * Filesystem media store under `MEDIA_ROOT` (default `storage/task-media`).
 * Final objects live at `{root}/files/{key}`; in-flight chunks at `{root}/uploads/{session}/`.
 */
export class LocalMediaStorage implements MediaStorage {
  readonly minChunkBytes = 256 * 1024;

  constructor(private readonly root: string) {}

  async ensureReady(): Promise<void> {
    await mkdir(join(this.root, "files"), { recursive: true });
    await mkdir(join(this.root, "uploads"), { recursive: true });
  }

  objectKey(ref: MediaObjectRef): string {
    return `${ref.projectId}/${ref.taskId}/${ref.fileUuid}`;
  }

  uploadDir(sessionUuid: string): string {
    return join(this.root, "uploads", sessionUuid);
  }

  filePath(storageKey: string): string {
    return join(this.root, "files", storageKey);
  }

  async beginUpload(input: { sessionUuid: string; contentType: string; objectKey: string }): Promise<BeginUploadResult> {
    await mkdir(this.uploadDir(input.sessionUuid), { recursive: true });
    return { handle: input.sessionUuid, objectKey: input.objectKey };
  }

  async writeChunk(input: { handle: string; sessionUuid: string; objectKey: string; index: number; data: Buffer }): Promise<WriteChunkResult> {
    const dir = this.uploadDir(input.sessionUuid);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `chunk-${input.index}`), input.data);
    return { etag: null };
  }

  async completeUpload(input: {
    handle: string;
    sessionUuid: string;
    objectKey: string;
    chunkCount: number;
    etags: Array<string | null>;
  }): Promise<void> {
    const finalPath = this.filePath(input.objectKey);
    await mkdir(dirname(finalPath), { recursive: true });
    const tmp = `${finalPath}.partial`;
    const out = createWriteStream(tmp);
    try {
      for (let i = 0; i < input.chunkCount; i += 1) {
        const chunk = await readFile(join(this.uploadDir(input.sessionUuid), `chunk-${i}`));
        if (!out.write(chunk)) await new Promise<void>((resolve) => out.once("drain", resolve));
      }
      await new Promise<void>((resolve, reject) => {
        out.end(() => resolve());
        out.on("error", reject);
      });
      await rename(tmp, finalPath);
    } catch (error) {
      out.destroy();
      await rm(tmp, { force: true }).catch(() => undefined);
      throw error;
    } finally {
      await this.abortUpload({ handle: input.handle, sessionUuid: input.sessionUuid, objectKey: input.objectKey });
    }
  }

  async abortUpload(input: { handle: string; sessionUuid: string; objectKey: string }): Promise<void> {
    await rm(this.uploadDir(input.sessionUuid), { recursive: true, force: true });
  }

  async open(storageKey: string): Promise<{ stream: Readable; size: number }> {
    const path = this.filePath(storageKey);
    const info = await stat(path);
    return { stream: createReadStream(path), size: info.size };
  }

  async removeFile(storageKey: string): Promise<void> {
    await rm(this.filePath(storageKey), { force: true });
  }
}
