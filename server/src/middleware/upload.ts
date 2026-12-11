import multer from 'multer';
import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

const proofUploadMulter = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_PROOF_SIZE_MB * 1024 * 1024,
    files: 1
  }
}).single('screenshot');

const productImagesMulter = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 3 * 1024 * 1024,
    files: 6
  }
}).array('images', 6);

function handleMulterError(err: unknown, next: NextFunction): void {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      next(new AppError(413, 'FILE_TOO_LARGE', 'Uploaded file exceeds the size limit'));
      return;
    }
    next(new AppError(400, 'VALIDATION_ERROR', err.message));
    return;
  }
  if (err) {
    next(err);
    return;
  }
  next();
}

export function uploadProofScreenshot(req: Request, res: Response, next: NextFunction): void {
  proofUploadMulter(req, res, (err) => handleMulterError(err, next));
}

export function uploadProductImages(req: Request, res: Response, next: NextFunction): void {
  productImagesMulter(req, res, (err) => handleMulterError(err, next));
}
