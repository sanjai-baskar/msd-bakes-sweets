export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMITED'
  | 'INTERNAL'
  | 'OUT_OF_STOCK'
  | 'UNAVAILABLE_AT_BRANCH'
  | 'BELOW_MIN_ORDER'
  | 'PROOF_ALREADY_PENDING'
  | 'MAX_ATTEMPTS'
  | 'ORDER_NOT_AWAITING_PROOF'
  | 'DUPLICATE_UTR'
  | 'DUPLICATE_PROOF_IMAGE'
  | 'PROOF_WINDOW_EXPIRED'
  | 'ALREADY_REVIEWED'
  | 'AMOUNT_MISMATCH_CONFIRM_REQUIRED'
  | 'INVALID_TRANSITION'
  | 'ACCOUNT_LOCKED';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly fields?: Record<string, string>;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    fields?: Record<string, string>
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.fields = fields;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
