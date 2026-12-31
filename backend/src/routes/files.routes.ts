import { Router } from 'express';
import { prisma } from '../db';
import { uploadPath } from '../services/upload.service';
import { handle, notFound } from '../utils/http';

const router = Router();

// <img> and <audio> cannot send the Authorization header, so the random UUID in
// the address is the key to the file.
router.get(
  '/:id',
  handle(async (req, res) => {
    if (!/^[0-9a-f-]{36}$/.test(req.params.id)) throw notFound('فایل پیدا نشد');
    const file = await prisma.attachment.findUnique({ where: { id: req.params.id } });
    if (!file) throw notFound('فایل پیدا نشد');

    const inline = file.kind !== 'file';
    res.set({
      'Content-Type': file.mime,
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cache-Control': 'private, max-age=31536000, immutable',
      'Referrer-Policy': 'no-referrer',
    });
    await new Promise<void>((resolve, reject) => {
      res.sendFile(uploadPath(file.id), { cacheControl: false }, (error) => {
        if (!error || res.headersSent) resolve();
        else reject(notFound('فایل پیدا نشد'));
      });
    });
  })
);

export default router;
