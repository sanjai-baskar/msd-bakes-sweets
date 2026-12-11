import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import FileType from 'file-type';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function getUploadPaths() {
  const baseDir = path.resolve(process.cwd(), env.UPLOAD_DIR);
  return {
    baseDir,
    proofsDir: path.join(baseDir, 'proofs'),
    productsDir: path.join(baseDir, 'public_products')
  };
}

export async function ensureUploadDirs(): Promise<void> {
  const { proofsDir, productsDir } = getUploadPaths();
  await fs.mkdir(proofsDir, { recursive: true });
  await fs.mkdir(productsDir, { recursive: true });
}

export async function validateAndProcessImage(
  buffer: Buffer,
  maxBytes: number
): Promise<{ processed: Buffer; hash: string; mime: string }> {
  if (!buffer || buffer.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Image file is required');
  }
  if (buffer.length > maxBytes) {
    throw new AppError(
      413,
      'FILE_TOO_LARGE',
      `File size exceeds ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit`
    );
  }

  const detected = await FileType.fromBuffer(buffer);
  if (!detected || !ALLOWED_MIMES.has(detected.mime)) {
    throw new AppError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Only JPEG, PNG, and WebP images are supported'
    );
  }

  const hash = crypto.createHash('sha256').update(buffer).digest('hex');

  try {
    const processed = await sharp(buffer)
      .rotate() // auto-orient based on EXIF before stripping
      .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();

    return { processed, hash, mime: detected.mime };
  } catch {
    throw new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Invalid or corrupted image file');
  }
}

export async function saveProofImage(buffer: Buffer): Promise<{
  filename: string;
  hash: string;
}> {
  await ensureUploadDirs();
  const maxBytes = env.MAX_PROOF_SIZE_MB * 1024 * 1024;
  const { processed, hash } = await validateAndProcessImage(buffer, maxBytes);
  const filename = `${uuidv4()}.webp`;
  const { proofsDir } = getUploadPaths();
  await fs.writeFile(path.join(proofsDir, filename), processed);
  return { filename, hash };
}

export async function saveProductImage(buffer: Buffer): Promise<{ url: string }> {
  await ensureUploadDirs();
  const maxBytes = 3 * 1024 * 1024;
  const { processed } = await validateAndProcessImage(buffer, maxBytes);
  const filename = `${uuidv4()}.webp`;
  const { productsDir } = getUploadPaths();
  await fs.writeFile(path.join(productsDir, filename), processed);
  return { url: `/api/v1/uploads/products/${filename}` };
}

export async function readProofImage(filename: string): Promise<Buffer> {
  const safeName = path.basename(filename);
  const { proofsDir } = getUploadPaths();
  const fullPath = path.join(proofsDir, safeName);
  try {
    return await fs.readFile(fullPath);
  } catch {
    throw new AppError(404, 'NOT_FOUND', 'Proof image not found');
  }
}

export async function readProductImage(filename: string): Promise<Buffer> {
  const safeName = path.basename(filename);
  const { productsDir } = getUploadPaths();
  const fullPath = path.join(productsDir, safeName);
  try {
    return await fs.readFile(fullPath);
  } catch {
    throw new AppError(404, 'NOT_FOUND', 'Product image not found');
  }
}

export function createSignedProofToken(proofId: string, ttlSeconds = 300): {
  exp: number;
  sig: string;
} {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(`${proofId}:${exp}`)
    .digest('hex');
  return { exp, sig };
}

export function verifySignedProofToken(proofId: string, expStr: string, sig: string): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(`${proofId}:${exp}`)
    .digest('hex');
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}
