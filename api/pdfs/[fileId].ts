import {
  authenticateRequest,
  requireActiveAccount,
  requireVerifiedAdmin,
} from '../../server/lib/auth.ts';
import { getAdminState } from '../../server/lib/firebaseAdmin.ts';
import {
  applyCors,
  getRouteParam,
  requireMethod,
  sendJson,
  sendPdf,
  type ApiRequest,
  type ApiResponse,
} from '../../server/lib/http.ts';
import {
  deletePdfFromStorage,
  getPdfBufferFromStorage,
  isSafePdfFileId,
} from '../../server/lib/pdfStorage.ts';
import { isSeedPdfFileId } from '../../server/lib/seedPdfs.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (!requireMethod(req, res, ['GET', 'DELETE'])) return;

  const fileId = getRouteParam(req, 'fileId');
  if (!fileId || !isSafePdfFileId(fileId)) {
    sendJson(res, 400, { error: 'Identifier berkas PDF tidak valid.' });
    return;
  }

  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const authContext = await authenticateRequest(req, res);
    if (!authContext) return;
    if (!requireActiveAccount(res, authContext)) return;

    try {
      const pdfBuffer = await getPdfBufferFromStorage(fileId);
      if (!pdfBuffer) {
        sendJson(res, 404, { error: 'Berkas PDF tidak ditemukan di Firebase Storage.' });
        return;
      }
      sendPdf(res, fileId, pdfBuffer);
    } catch (err) {
      console.error('Firebase Storage read failed:', err instanceof Error ? err.message : err);
      sendJson(res, 502, { error: 'Gagal memuat berkas PDF dari Firebase Storage.' });
    }
    return;
  }

  if (method === 'DELETE') {
    const authContext = await authenticateRequest(req, res);
    if (!authContext) return;
    if (!requireVerifiedAdmin(res, authContext)) return;

    if (isSeedPdfFileId(fileId)) {
      sendJson(res, 200, { deleted: false, reason: 'seeded_preserved' });
      return;
    }

    const { storageConfigured } = getAdminState();
    if (!storageConfigured) {
      sendJson(res, 503, {
        error:
          'Firebase Storage belum terkonfigurasi di server. Atur FIREBASE_STORAGE_BUCKET dan kredensial Firebase Admin SDK.',
      });
      return;
    }

    try {
      await deletePdfFromStorage(fileId);
      sendJson(res, 200, { deleted: true });
    } catch (err) {
      console.error('Firebase Storage delete failed:', err instanceof Error ? err.message : err);
      sendJson(res, 502, { error: 'Gagal menghapus berkas PDF dari Firebase Storage.' });
    }
  }
}
