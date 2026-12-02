import type { Request, Response } from "express";
import type { TaskRemarkService } from "../../domain/services/TaskRemarkService.ts";
import { requireAuth } from "../context.ts";
import { ok } from "../response.ts";
import { createCustomTaskRemarkSchema, parse, updateCustomTaskRemarkSchema, uuid } from "../validate.ts";

/** Remarks catalogue: list for every signed-in user; mutations are admin-only in the service. */
export class TaskRemarkController {
  constructor(private readonly remarks: TaskRemarkService) {}

  list = async (req: Request, res: Response) => {
    const { actor } = requireAuth(req);
    ok(res, await this.remarks.listOptions(actor));
  };

  create = async (req: Request, res: Response) => {
    const { actor } = requireAuth(req);
    ok(res, await this.remarks.create(actor, parse(createCustomTaskRemarkSchema, req.body)), 201);
  };

  update = async (req: Request, res: Response) => {
    const { actor } = requireAuth(req);
    ok(res, await this.remarks.update(actor, parse(uuid, req.params.remarkUuid), parse(updateCustomTaskRemarkSchema, req.body)));
  };

  remove = async (req: Request, res: Response) => {
    const { actor } = requireAuth(req);
    await this.remarks.remove(actor, parse(uuid, req.params.remarkUuid));
    ok(res, null);
  };
}
