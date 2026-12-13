import { getAdminState, IS_VERCEL } from '../server/lib/firebaseAdmin.ts';
import { applyCors, requireMethod, sendJson, type ApiRequest, type ApiResponse } from '../server/lib/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (!requireMethod(req, res, ['GET'])) return;

  const state = getAdminState();
  sendJson(res, 200, {
    status: 'ok',
    authConfigured: Boolean(state.adminApp),
    adminSdkFirestore: state.hasServiceAccountCredentials,
    storageConfigured: state.storageConfigured,
    storageBackend: 'firebase-storage',
    environment: IS_VERCEL ? 'vercel' : 'node',
  });
}
