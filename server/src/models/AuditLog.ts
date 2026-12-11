import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAuditLog extends Document {
  _id: Types.ObjectId;
  actorId?: Types.ObjectId;
  action: string;
  entity: string;
  entityId: string;
  meta?: Record<string, unknown>;
  at: Date;
}

const auditLogSchema = new Schema<IAuditLog>({
  actorId: { type: Schema.Types.ObjectId, ref: 'User' },
  action: { type: String, required: true },
  entity: { type: String, required: true },
  entityId: { type: String, required: true },
  meta: { type: Schema.Types.Mixed },
  at: { type: Date, default: Date.now, index: true }
});

auditLogSchema.index({ entity: 1, entityId: 1, at: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
