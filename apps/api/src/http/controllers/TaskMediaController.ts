import type { Request, Response } from "express";
import { TASK_MEDIA_MAX_CHUNK_BYTES } from "@scope/contracts";
import type { TaskMediaService } from "../../domain/services/TaskMediaService.ts";
import { ValidationError } from "../../domain/errors.ts";
import { requireAuth } from "../context.ts";
import { ok } from "../response.ts";
import { initiateTaskUploadSchema, parse, uuid } from "../validate.ts";

function sendMedia(
  res: Response,
  payload: { row: { content_type: string; file_name: string }; stream?: NodeJS.ReadableStream; size?: number; redirectUrl?: string },
) {
  if (payload.redirectUrl) {
    res.setHeader("Cache-Control", "private, no-store");
    res.redirect(302, payload.redirectUrl);
    return;
  }
  if (!payload.stream || payload.size === undefined) {
    throw new ValidationError([{ field: "attachmentUuid", message: "The file could not be opened." }]);
  }
  res.status(200);
  res.setHeader("Content-Type", payload.row.content_type);
  res.setHeader("Content-Length", String(payload.size));
  res.setHeader("Content-Disposition", `inline; filename="${payload.row.file_name.replace(/"/g, "")}"`);
  res.setHeader("Cache-Control", "private, max-age=3600");
  payload.stream.pipe(res);
}

export class TaskMediaController {
  constructor(private readonly media: TaskMediaService) {}

  initiate = async (req: Request, res: Response) => {
    const { actor } = requireAuth(req);
    const input = parse(initiateTaskUploadSchema, req.body);
    ok(res, await this.media.initiate(actor, parse(uuid, req.params.taskUuid), input), 201);
  };

  putChunk = async (req: Request, res: Response) => {
    const { actor } = requireAuth(req);
    const index = Number(req.params.index);
    if (!Number.isInteger(index) || index < 0) throw new ValidationError([{ field: "index", message: "Chunk index must be a non-negative integer." }]);
    const body = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body ?? []);
    if (body.length > TASK_MEDIA_MAX_CHUNK_BYTES) {
      throw new ValidationError([{ field: "body", message: "Chunk is too large." }]);
    }
    ok(res, await this.media.putChunk(actor, parse(uuid, req.params.taskUuid), parse(uuid, req.params.uploadUuid), index, body));
  };

  complete = async (req: Request, res: Response) => {
    const { actor } = requireAuth(req);
    ok(res, await this.media.complete(actor, parse(uuid, req.params.taskUuid), parse(uuid, req.params.uploadUuid)), 201);
  };

  remove = async (req: Request, res: Response) => {
    const { actor } = requireAuth(req);
    await this.media.remove(actor, parse(uuid, req.params.taskUuid), parse(uuid, req.params.attachmentUuid));
    ok(res, null);
  };

  content = async (req: Request, res: Response) => {
    const { actor } = requireAuth(req);
    sendMedia(res, await this.media.openContent(actor, parse(uuid, req.params.attachmentUuid)));
  };

  publicContent = async (req: Request, res: Response) => {
    sendMedia(res, await this.media.openPublicContent(String(req.params.token), parse(uuid, req.params.attachmentUuid)));
  };
}
