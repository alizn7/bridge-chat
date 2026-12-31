import fs from 'fs/promises';
import path from 'path';
import { config } from '../config';
import { prisma } from '../db';
import { badRequest } from '../utils/http';
import { consoleLog } from '../utils/logger';

export type AttachmentKind = 'image' | 'voice' | 'file';

const startsWith = (buf: Buffer, bytes: number[], offset = 0) => bytes.every((b, i) => buf[offset + i] === b);

// The type comes from the file's own bytes. The browser's claim is not trusted,
// because these files are served from the same origin as the app.
export const sniffMime = (buf: Buffer, kind: AttachmentKind): string | null => {
  if (kind === 'image') {
    if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47])) return 'image/png';
    if (startsWith(buf, [0xff, 0xd8, 0xff])) return 'image/jpeg';
    if (buf.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
    if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
    return null;
  }
  if (kind === 'voice') {
    if (startsWith(buf, [0x1a, 0x45, 0xdf, 0xa3])) return 'audio/webm';
    if (buf.toString('latin1', 0, 4) === 'OggS') return 'audio/ogg';
    if (buf.toString('latin1', 4, 8) === 'ftyp') return 'audio/mp4';
    return null;
  }
  return 'application/octet-stream';
};

export const uploadPath = (id: string) => path.join(config.uploadDir, id);

const bounded = (value: unknown, max: number): number | null => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 && n <= max ? n : null;
};

export const saveUpload = async (
  file: { path: string; size: number; originalname: string },
  uploaderId: number,
  kind: AttachmentKind,
  meta: Record<string, unknown>
) => {
  try {
    const handle = await fs.open(file.path, 'r');
    const head = Buffer.alloc(16);
    await handle.read(head, 0, 16, 0).finally(() => handle.close());

    const mime = sniffMime(head, kind);
    if (!mime) throw badRequest(kind === 'image' ? 'فقط PNG، JPEG، GIF و WebP پذیرفته می‌شود' : 'قالب صدا پشتیبانی نمی‌شود');

    // Multer reads multipart names as latin1, which breaks Persian file names.
    const name = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const attachment = await prisma.attachment.create({
      data: {
        kind,
        mime,
        name: path.basename(name).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 200) || 'file',
        size: file.size,
        width: kind === 'image' ? bounded(meta.width, 20000) : null,
        height: kind === 'image' ? bounded(meta.height, 20000) : null,
        duration: kind === 'voice' ? bounded(meta.duration, 3600) : null,
        uploaderId,
      },
    });
    await fs.rename(file.path, uploadPath(attachment.id));
    return attachment;
  } catch (error) {
    await fs.rm(file.path, { force: true });
    throw error;
  }
};

export const removeFiles = async (ids: string[]) => {
  await Promise.all(ids.map((id) => fs.rm(uploadPath(id), { force: true })));
};

export const cleanOrphans = async () => {
  const orphans = await prisma.attachment.findMany({
    where: { messageId: null, createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    select: { id: true },
  });
  if (orphans.length === 0) return;
  const ids = orphans.map((o) => o.id);
  await prisma.attachment.deleteMany({ where: { id: { in: ids }, messageId: null } });
  await removeFiles(ids);
  consoleLog('INFO', `Removed ${ids.length} unsent uploads`);
};
