import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { config } from '../config';

const incoming = path.join(config.uploadDir, '.incoming');
fs.mkdirSync(incoming, { recursive: true });

export const receiveFile = multer({
  dest: incoming,
  limits: { fileSize: config.maxUploadBytes, files: 1, fields: 5, fieldSize: 200 },
}).single('file');
