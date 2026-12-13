import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ALLOWED_UPLOAD_MIME_TYPES, MAX_UPLOAD_BYTES } from '@visual-mind/shared';
import { env } from '../config/env.js';
import { ApiError } from '../middleware/errorHandler.js';

export interface StoredFileResult {
  storageProvider: 'cloudinary' | 'supabase' | 'local';
  storageKey: string;
  url: string;
  thumbnailUrl?: string;
}

export interface StorageProvider {
  upload(params: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
    ownerId: string;
  }): Promise<StoredFileResult>;
  delete(storageKey: string): Promise<void>;
}

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || 'upload';
}

export function validateUploadFile(file: Express.Multer.File | undefined): Express.Multer.File {
  if (!file) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'File is required');
  }
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(file.mimetype as (typeof ALLOWED_UPLOAD_MIME_TYPES)[number])) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `Unsupported file type: ${file.mimetype}. Allowed types: ${ALLOWED_UPLOAD_MIME_TYPES.join(', ')}`
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ApiError(400, 'VALIDATION_ERROR', `File exceeds maximum size of ${MAX_UPLOAD_BYTES} bytes`);
  }
  return file;
}

class LocalDiskStorageProvider implements StorageProvider {
  private readonly rootDir = path.resolve(process.cwd(), 'uploads');

  async upload(params: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
    ownerId: string;
  }): Promise<StoredFileResult> {
    const safeName = sanitizeFileName(params.fileName);
    const uniqueKey = `${params.ownerId}/${crypto.randomUUID()}-${safeName}`;
    const fullPath = path.join(this.rootDir, uniqueKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.buffer);

    return {
      storageProvider: 'local',
      storageKey: uniqueKey,
      url: `/api/v1/attachments/file/${encodeURIComponent(uniqueKey)}`,
    };
  }

  async delete(storageKey: string): Promise<void> {
    const fullPath = path.resolve(this.rootDir, storageKey);
    if (!fullPath.startsWith(this.rootDir)) {
      return;
    }
    await fs.unlink(fullPath).catch(() => undefined);
  }
}

class CloudinaryStorageProvider implements StorageProvider {
  async upload(params: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
    ownerId: string;
  }): Promise<StoredFileResult> {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Cloudinary credentials are not configured');
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const folder = `visual-mind/${params.ownerId}`;
    const signaturePayload = `folder=${folder}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`;
    const signature = crypto.createHash('sha1').update(signaturePayload).digest('hex');

    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(params.buffer)], { type: params.mimeType }),
      sanitizeFileName(params.fileName)
    );
    form.append('api_key', env.CLOUDINARY_API_KEY);
    form.append('timestamp', timestamp);
    form.append('folder', folder);
    form.append('signature', signature);

    const resourceType = params.mimeType.startsWith('video/')
      ? 'video'
      : params.mimeType === 'application/pdf'
        ? 'raw'
        : 'image';

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`,
      { method: 'POST', body: form }
    );

    if (!response.ok) {
      throw new ApiError(502, 'INTERNAL_ERROR', 'Failed to upload attachment to Cloudinary');
    }

    const payload = (await response.json()) as { public_id: string; secure_url: string };
    return {
      storageProvider: 'cloudinary',
      storageKey: `${resourceType}:${payload.public_id}`,
      url: payload.secure_url,
    };
  }

  async delete(storageKey: string): Promise<void> {
    if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
      return;
    }
    const [resourceType, publicId] = storageKey.includes(':')
      ? storageKey.split(':', 2)
      : ['image', storageKey];
    if (!publicId) return;

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = crypto
      .createHash('sha1')
      .update(`public_id=${publicId}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET}`)
      .digest('hex');

    const form = new FormData();
    form.append('public_id', publicId);
    form.append('api_key', env.CLOUDINARY_API_KEY);
    form.append('timestamp', timestamp);
    form.append('signature', signature);

    await fetch(
      `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/${resourceType}/destroy`,
      { method: 'POST', body: form }
    ).catch(() => undefined);
  }
}

class SupabaseStorageProvider implements StorageProvider {
  async upload(params: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
    ownerId: string;
  }): Promise<StoredFileResult> {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Supabase storage credentials are not configured');
    }

    const safeName = sanitizeFileName(params.fileName);
    const objectKey = `${params.ownerId}/${crypto.randomUUID()}-${safeName}`;
    const bucket = env.SUPABASE_STORAGE_BUCKET;
    const uploadUrl = `${env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/${bucket}/${objectKey}`;

    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': params.mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(params.buffer),
    });

    if (!response.ok) {
      throw new ApiError(502, 'INTERNAL_ERROR', 'Failed to upload attachment to Supabase Storage');
    }

    return {
      storageProvider: 'supabase',
      storageKey: objectKey,
      url: `${env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${objectKey}`,
    };
  }

  async delete(storageKey: string): Promise<void> {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return;
    const bucket = env.SUPABASE_STORAGE_BUCKET;
    const url = `${env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/${bucket}/${storageKey}`;
    await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    }).catch(() => undefined);
  }
}

export function getStorageProvider(): StorageProvider {
  if (env.STORAGE_PROVIDER === 'cloudinary') return new CloudinaryStorageProvider();
  if (env.STORAGE_PROVIDER === 'supabase') return new SupabaseStorageProvider();
  return new LocalDiskStorageProvider();
}
