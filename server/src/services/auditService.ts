import { Types } from 'mongoose';
import { AuditLog } from '../models/AuditLog';

export async function writeAuditLog(params: {
  actorId?: string | Types.ObjectId;
  action: string;
  entity: string;
  entityId: string | Types.ObjectId;
  meta?: Record<string, unknown>;
}): Promise<void> {
  await AuditLog.create({
    actorId: params.actorId ? new Types.ObjectId(params.actorId) : undefined,
    action: params.action,
    entity: params.entity,
    entityId: String(params.entityId),
    meta: params.meta,
    at: new Date()
  });
}
