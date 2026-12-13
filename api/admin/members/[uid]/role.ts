import { getAuth } from 'firebase-admin/auth';
import { authenticateRequest, requireVerifiedAdmin } from '../../../../server/lib/auth.ts';
import { getAdminState } from '../../../../server/lib/firebaseAdmin.ts';
import {
  applyCors,
  getRouteParam,
  readJsonBody,
  requireMethod,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../../../../server/lib/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (!requireMethod(req, res, ['POST'])) return;

  const authContext = await authenticateRequest(req, res);
  if (!authContext) return;
  if (!requireVerifiedAdmin(res, authContext)) return;

  const targetUid = getRouteParam(req, 'uid');
  if (!targetUid || !/^[a-zA-Z0-9_\-]{1,128}$/.test(targetUid)) {
    sendJson(res, 400, { error: 'ID pengguna tidak valid.' });
    return;
  }

  if (targetUid === authContext.authUser.uid) {
    sendJson(res, 400, { error: 'Anda tidak dapat mengubah peran akun Anda sendiri.' });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Format body JSON tidak valid.' });
    return;
  }

  const nextRole = body.role;
  if (nextRole !== 'admin' && nextRole !== 'member') {
    sendJson(res, 400, { error: 'Peran harus bernilai "admin" atau "member".' });
    return;
  }

  const { adminApp, adminDb, hasServiceAccountCredentials } = getAdminState();
  if (!hasServiceAccountCredentials || !adminApp || !adminDb) {
    sendJson(res, 200, {
      updated: false,
      syncedClaims: false,
      mode: 'firestore_rules_only',
      message:
        'Kredensial Firebase Admin service account belum diatur di server. Pembaruan peran dilakukan melalui aturan keamanan Firestore terverifikasi.',
    });
    return;
  }

  try {
    await getAuth(adminApp).setCustomUserClaims(targetUid, {
      admin: nextRole === 'admin',
      role: nextRole,
    });
    await adminDb.collection('users').doc(targetUid).set(
      {
        role: nextRole,
        updatedAt: new Date(),
      },
      { merge: true }
    );
    sendJson(res, 200, {
      updated: true,
      syncedClaims: true,
      uid: targetUid,
      role: nextRole,
    });
  } catch (err) {
    sendJson(res, 500, {
      error:
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui klaim peran di Firebase Auth.',
    });
  }
}
