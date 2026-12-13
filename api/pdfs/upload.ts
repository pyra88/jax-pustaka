import crypto from 'node:crypto';
import path from 'node:path';
import type { Request, Response } from 'express';
import multer from 'multer';
import { PDFDocument } from 'pdf-lib';
import { authenticateRequest, requireVerifiedAdmin } from '../../server/lib/auth.ts';
import { getAdminState } from '../../server/lib/firebaseAdmin.ts';
import {
  applyCors,
  requireMethod,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../server/lib/http.ts';
import { uploadPdfToStorage } from '../../server/lib/pdfStorage.ts';

const MAX_PDF_BYTES = 25 * 1024 * 1024;

// Disable Vercel's default body parser so multer can stream multipart/form-data
export const config = {
  api: {
    bodyParser: false,
  },
};

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === 'application/pdf';
    const isPdfExt = file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdfMime && !isPdfExt) {
      cb(new Error('Hanya file berformat PDF yang diperbolehkan.'));
      return;
    }
    cb(null, true);
  },
}).single('pdf');

function runMulter(req: ApiRequest, res: ApiResponse): Promise<Express.Multer.File | undefined> {
  return new Promise((resolve, reject) => {
    uploadMiddleware(req as unknown as Request, res as unknown as Response, (err: unknown) => {
      if (err) {
        reject(err);
        return;
      }
      resolve((req as unknown as { file?: Express.Multer.File }).file);
    });
  });
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (!requireMethod(req, res, ['POST'])) return;

  const authContext = await authenticateRequest(req, res);
  if (!authContext) return;
  if (!requireVerifiedAdmin(res, authContext)) return;

  const { storageConfigured } = getAdminState();
  if (!storageConfigured) {
    sendJson(res, 503, {
      error:
        'Firebase Storage belum terkonfigurasi di server. Atur FIREBASE_STORAGE_BUCKET dan kredensial Firebase Admin SDK (FIREBASE_CLIENT_EMAIL & FIREBASE_PRIVATE_KEY atau FIREBASE_SERVICE_ACCOUNT_KEY) di Environment Variables.',
    });
    return;
  }

  let file: Express.Multer.File | undefined;
  try {
    file = await runMulter(req, res);
  } catch (err) {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        sendJson(res, 400, { error: 'Ukuran file PDF maksimal 25 MB.' });
        return;
      }
      sendJson(res, 400, { error: err.message });
      return;
    }
    sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Gagal membaca berkas unggahan.',
    });
    return;
  }

  if (!file || !file.buffer || file.buffer.length < 5) {
    sendJson(res, 400, { error: 'File PDF tidak ditemukan dalam permintaan.' });
    return;
  }

  const header = file.buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    sendJson(res, 400, { error: 'File yang diunggah bukan dokumen PDF yang valid.' });
    return;
  }

  let pageCount = 1;
  try {
    const parsedPdf = await PDFDocument.load(file.buffer, { ignoreEncryption: true });
    pageCount = Math.max(1, parsedPdf.getPageCount());
  } catch {
    sendJson(res, 400, { error: 'Gagal memproses file PDF. Pastikan berkas tidak rusak.' });
    return;
  }

  const safeFileId = `pdf_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.pdf`;
  const cleanOriginalName =
    path
      .basename(file.originalname)
      .replace(/[^a-zA-Z0-9_.\-\s]/g, '_')
      .slice(0, 180) || safeFileId;

  try {
    await uploadPdfToStorage({
      fileId: safeFileId,
      buffer: file.buffer,
      originalName: cleanOriginalName,
      uploadedBy: authContext.authUser.uid,
    });
  } catch (err) {
    console.error('Firebase Storage upload failed:', err instanceof Error ? err.message : err);
    sendJson(res, 502, {
      error: 'Gagal menyimpan berkas PDF ke Firebase Storage. Periksa konfigurasi bucket dan izin server.',
    });
    return;
  }

  sendJson(res, 201, {
    pdfFileId: safeFileId,
    pdfFileName: cleanOriginalName,
    fileSizeBytes: file.buffer.length,
    pageCount,
    storageBackend: 'firebase-storage',
  });
}
